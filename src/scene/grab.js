/** Tải một tệp trong public/. as: 'blob', 'text' hoặc 'arrayBuffer'. Mạng chập chờn thì tự thử lại thêm hai lần. */
export async function grab(path, as) {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(import.meta.env.BASE_URL + path);
      if (!res.ok) throw Object.assign(new Error(`Không tải được ${path} (${res.status})`), { missing: res.status < 500 });
      return await res[as]();
    } catch (e) {
      if (i === 2 || e.missing) throw e;
      await new Promise((r) => setTimeout(r, 500 * 3 ** i));
    }
  }
}
