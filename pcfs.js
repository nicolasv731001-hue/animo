/* Accès à un dossier du PC (File System Access API : Chrome / Edge). Le dossier choisi est mémorisé (IndexedDB) ; il faut juste ré-autoriser. */
(function () {
  const DB = 'animo-pcfs', ST = 'h';
  const idb = () => new Promise((ok, ko) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
  const tx = async (mode, fn) => { const d = await idb(); return new Promise((ok, ko) => { const t = d.transaction(ST, mode), s = t.objectStore(ST), r = fn(s); t.oncomplete = () => ok(r && r.result); t.onerror = () => ko(t.error); }); };
  const sup = () => typeof window.showDirectoryPicker === 'function';
  window.PCFS = {
    supported: sup,
    async saved(name) { try { return (await tx('readonly', (s) => s.get(name))) || null; } catch (e) { return null; } },
    async forget(name) { try { await tx('readwrite', (s) => s.delete(name)); } catch (e) { /* */ } },
    async perm(h, write) { if (!h) return false; const o = { mode: write ? 'readwrite' : 'read' }; try { if ((await h.queryPermission(o)) === 'granted') return true; return (await h.requestPermission(o)) === 'granted'; } catch (e) { return false; } },
    async queryOnly(h, write) { try { return (await h.queryPermission({ mode: write ? 'readwrite' : 'read' })) === 'granted'; } catch (e) { return false; } },
    async pick(name, write) { const h = await window.showDirectoryPicker({ mode: write ? 'readwrite' : 'read', id: String(name).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 32) }); try { await tx('readwrite', (s) => s.put(h, name)); } catch (e) { /* non mémorisé */ } return h; },
    async list(dir, depth) { const out = []; const walk = async (d, pre, lv) => { for await (const [n, h] of d.entries()) { if (h.kind === 'file') out.push({ n: pre + n, h }); else if (lv < (depth == null ? 2 : depth)) await walk(h, pre + n + '/', lv + 1); } }; await walk(dir, '', 0); return out; },
    async sub(dir, path) { let d = dir; for (const p of path.split('/').filter(Boolean)) d = await d.getDirectoryHandle(p, { create: true }); return d; },
    async write(dir, path, blob) { const parts = path.split('/'), fn = parts.pop(), d = await this.sub(dir, parts.join('/')); const f = await d.getFileHandle(fn, { create: true }), w = await f.createWritable(); await w.write(blob); await w.close(); },
    async exists(dir, path) { try { const parts = path.split('/'), fn = parts.pop(); let d = dir; for (const p of parts) d = await d.getDirectoryHandle(p); await d.getFileHandle(fn); return true; } catch (e) { return false; } },
    async remove(dir, path) { const parts = path.split('/'), fn = parts.pop(); let d = dir; for (const p of parts) d = await d.getDirectoryHandle(p); await d.removeEntry(fn); },
    kind(n) { const x = n.toLowerCase().split('.').pop(); return /^(jpg|jpeg|png|webp|gif|bmp|avif)$/.test(x) ? 'image' : /^(mp3|ogg|wav|m4a|aac|flac|opus)$/.test(x) ? 'audio' : /^(mp4|webm|mov|m4v|mkv)$/.test(x) ? 'video' : ''; }
  };
})();
