'use strict';
/* Decal to Mesh server side: GLB export + upload to Roblox (mesh part, textured, multi-part, model fallback). */
const fs = require('fs');
const path = require('path');
const E = require('../public/static/mesh-engine.js');
const rb = require('./roblox');
const cfg = require('./config');

function sanitizePolys(polys) {
  if (!Array.isArray(polys)) throw new Error('polys tidak valid');
  const out = [];
  for (const p of polys.slice(0, 500)) {
    const outer = (p.outer || []).map(q => [Number(q[0]) || 0, Number(q[1]) || 0]);
    const holes = (p.holes || []).map(h => (h || []).map(q => [Number(q[0]) || 0, Number(q[1]) || 0])).filter(h => h.length >= 3);
    if (outer.length >= 3) out.push({ outer, holes });
  }
  if (!out.length) throw new Error('Bentuk mesh kosong');
  return out;
}

function buildFromBody(body) {
  const name = String(body.name || 'DecalMesh').replace(/[^A-Za-z0-9 _-]/g, '').trim().slice(0, 40) || 'DecalMesh';
  const params = body.params || {};
  if (Array.isArray(body.parts) && body.parts.length) {
    const partsRaw = body.parts.slice(0, 8).map(p => {
      const polys = sanitizePolys(p.polys);
      let px = 0;
      for (const q of polys) {
        let a = Math.abs(E.area(q.outer));
        for (const h of q.holes) a -= Math.abs(E.area(h));
        px += Math.max(0, a);
      }
      return { rgb: (p.rgb || [167, 139, 250]).map(v => Math.max(0, Math.min(255, Number(v) || 0))), polys, px };
    });
    const g = E.generateParts(partsRaw, 700, params);
    return { multi: true, name, params, parts: g.parts.map((p, i) => ({ rgb: partsRaw[i] ? partsRaw[i].rgb : p.rgb, mesh: p.mesh, polys: partsRaw[i] ? partsRaw[i].polys : p.polys })), mesh: g.mesh };
  }
  const polys = sanitizePolys(body.polys);
  const g = E.generate(polys, 700, params);
  const rgb = (body.rgb || [167, 139, 250]).map(v => Math.max(0, Math.min(255, Number(v) || 0)));
  return { multi: false, name, params, rgb, mesh: g.mesh };
}

/* Build binary GLB (glTF 2.0) from mesh(es) */
function toGlb(meshes) {
  // meshes: [{ name, rgb:[r,g,b], mesh:{positions,normals,indices} }]
  const chunks = [];
  let offset = 0;
  const bufferViews = [], accessors = [], meshesJson = [], nodes = [], materials = [];
  const pad4 = (buf) => { const extra = (4 - (buf.length % 4)) % 4; return extra ? Buffer.concat([buf, Buffer.alloc(extra)]) : buf; };
  meshes.forEach((m, mi) => {
    const pos = m.mesh.positions, nor = m.mesh.normals, idx = m.mesh.indices;
    const posBuf = Buffer.from(pos.buffer, pos.byteOffset, pos.byteLength);
    const norBuf = nor ? Buffer.from(nor.buffer, nor.byteOffset, nor.byteLength) : null;
    const idxBuf = Buffer.from(idx.buffer, idx.byteOffset, idx.byteLength);
    const pv = bufferViews.length;
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: posBuf.length, target: 34962 }); chunks.push(posBuf); offset += pad4(posBuf).length; if (pad4(posBuf).length !== posBuf.length) chunks.push(Buffer.alloc(pad4(posBuf).length - posBuf.length));
    let nv = null;
    if (norBuf) { nv = bufferViews.length; bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: norBuf.length, target: 34962 }); chunks.push(norBuf); offset += pad4(norBuf).length; if (pad4(norBuf).length !== norBuf.length) chunks.push(Buffer.alloc(pad4(norBuf).length - norBuf.length)); }
    const iv = bufferViews.length;
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: idxBuf.length, target: 34963 });
    chunks.push(idxBuf); offset += pad4(idxBuf).length; if (pad4(idxBuf).length !== idxBuf.length) chunks.push(Buffer.alloc(pad4(idxBuf).length - idxBuf.length));
    const verts = pos.length / 3;
    const pa = accessors.length;
    accessors.push({ bufferView: pv, componentType: 5126, count: verts, type: 'VEC3', min: m.mesh.min || undefined, max: m.mesh.max || undefined });
    if (pa >= 0) { delete accessors[pa].min; delete accessors[pa].max; }
    let na = null;
    if (nv !== null) { na = accessors.length; accessors.push({ bufferView: nv, componentType: 5126, count: verts, type: 'VEC3' }); }
    const ia = accessors.length;
    accessors.push({ bufferView: iv, componentType: 5125, count: idx.length, type: 'SCALAR' });
    materials.push({ name: 'mat' + mi, pbrMetallicRoughness: { baseColorFactor: [(m.rgb[0] || 0) / 255, (m.rgb[1] || 0) / 255, (m.rgb[2] || 0) / 255, 1], metallicFactor: 0, roughnessFactor: 0.7 } });
    const prim = { attributes: { POSITION: pa }, indices: ia, material: mi };
    if (na !== null) prim.attributes.NORMAL = na;
    meshesJson.push({ name: 'mesh' + mi, primitives: [prim] });
    nodes.push({ name: m.name || 'Mesh', mesh: mi });
  });
  const bin = Buffer.concat(chunks);
  const gltf = {
    asset: { version: '2.0', generator: 'MCHLERN STUDIO Decal to Mesh' },
    scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }],
    nodes, meshes: meshesJson, materials, accessors, bufferViews,
    buffers: [{ byteLength: bin.length }],
  };
  const jsonBuf = pad4(Buffer.from(JSON.stringify(gltf), 'utf8'));
  const binBuf = pad4(bin);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + jsonBuf.length + 8 + binBuf.length, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(jsonBuf.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(binBuf.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([header, jh, jsonBuf, bh, binBuf]);
}

function exportGlb(body) {
  const built = buildFromBody(body);
  const meshes = built.multi
    ? built.parts.map((p, i) => ({ name: built.name + '_' + (i + 1), rgb: p.rgb, mesh: p.mesh }))
    : [{ name: built.name, rgb: built.rgb, mesh: built.mesh }];
  return { glb: toGlb(meshes), built };
}

/* Upload mesh to Roblox. Returns result object compatible with mesh.js frontend:
   { mesh_id, texture_id?, tex_resolved?, texture_asset_id?, parts?, model_id?, notes } */
async function uploadBuilt(apiKey, targetType, targetId, built, opts = {}) {
  const notes = [];
  const key = apiKey || '';
  if (!key) throw new Error('Isi API key & target dulu di menu Setup.');
  const partOf = (mesh, rgb) => ({
    name: built.name, size: mesh.size, orientation: [0, 0, 0], rgb, material: (built.params && built.params.material) || 'SmoothPlastic',
    transparency: Number(built.params && built.params.transparency) || 0, reflectance: Number(built.params && built.params.reflectance) || 0,
    anchored: true, canCollide: true, castShadow: true,
  });
  if (built.multi) {
    const outParts = [];
    for (let i = 0; i < built.parts.length; i++) {
      const pt = built.parts[i];
      const glb = toGlb([{ name: built.name + '_' + (i + 1), rgb: pt.rgb, mesh: pt.mesh }]);
      const meshId = await uploadMeshOrModel(key, targetType, targetId, glb, built.name + '_' + (i + 1), outParts, i, notes, { rgb: pt.rgb, mesh: pt.mesh, params: built.params });
      if (meshId && meshId.mesh_id) outParts.push({ mesh_id: meshId.mesh_id, rgb: pt.rgb, size: pt.mesh.size, offset: pt.mesh.offset || [0, 0, 0], part: partOf(pt.mesh, pt.rgb) });
      else if (meshId && meshId.model_id) outParts.push({ model_id: meshId.model_id, rgb: pt.rgb, size: pt.mesh.size, offset: pt.mesh.offset || [0, 0, 0], part: partOf(pt.mesh, pt.rgb) });
    }
    return { parts: outParts, notes };
  }
  const glb = toGlb([{ name: built.name, rgb: built.rgb, mesh: built.mesh }]);
  const res = await uploadMeshOrModel(key, targetType, targetId, glb, built.name, null, 0, notes, { rgb: built.rgb, mesh: built.mesh, params: built.params });
  return Object.assign({}, res, { notes });
}

async function uploadMeshOrModel(apiKey, targetType, targetId, glbBuf, name, _arr, _i, notes, extra) {
  // 1) Model upload of GLB (Roblox imports GLB as Model with MeshPart)
  try {
    const r = await rb.uploadAssetAndWait(apiKey, targetType, targetId, 'Model', name, glbBuf, (name || 'Mesh') + '.glb', 'model/gltf-binary', 180000);
    return { model_id: String(r.assetId), mesh_id: null };
  } catch (e) {
    notes.push('Model GLB gagal: ' + e.message);
  }
  // 2) fallback: try Mesh asset (only works for Roblox-sourced mesh data, kept for parity)
  try {
    const r = await rb.uploadAssetAndWait(apiKey, targetType, targetId, 'Mesh', name, glbBuf, (name || 'Mesh') + '.glb', 'model/gltf-binary', 120000);
    return { mesh_id: String(r.assetId), model_id: null };
  } catch (e) {
    notes.push('Mesh gagal: ' + e.message);
  }
  throw new Error(notes.join(' ') || 'Upload mesh gagal');
}

function uploadTextured(apiKey, targetType, targetId, body, built) {
  // Textured mode: upload GLB model + texture PNG (Image) for parity with UI
  const name = String(body.name || 'DecalMesh');
  const glb = toGlb([{ name, rgb: [255, 255, 255], mesh: built.mesh }]);
  return (async () => {
    const notes = [];
    let textureId = null, texResolved = false;
    const b64 = body.robloxTexBase64 || '';
    if (b64) {
      try {
        const raw = String(b64).replace(/^data:image\/\w+;base64,/, '');
        const png = Buffer.from(raw, 'base64');
        if (png.length > 100) {
          const t = await rb.uploadAssetAndWait(apiKey, targetType, targetId, 'Decal', name + ' Texture', png, name + '.png', 'image/png', 120000);
          textureId = String(t.assetId); texResolved = true;
        }
      } catch (e) { notes.push(e.message); }
    }
    const m = await uploadMeshOrModel(apiKey, targetType, targetId, glb, name, null, 0, notes, {});
    // Frontend (original mesh.js) reads s.mesh_id; a GLB upload creates a Model asset, so expose its ID there.
    const id = m.mesh_id || m.model_id || null;
    return { mesh_id: id, model_id: m.model_id || null, texture_id: textureId, tex_resolved: texResolved, notes };
  })();
}

module.exports = { buildFromBody, exportGlb, uploadBuilt, uploadTextured, toGlb, E };
