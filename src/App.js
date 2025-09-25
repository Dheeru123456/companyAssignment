import React, { useEffect, useMemo, useRef, useState } from "react";
import Papa from "papaparse";
import { faker } from "@faker-js/faker";
import { motion } from "framer-motion";

// Enhanced UI: modern cards, soft shadows, hover effects, transitions, better pagination

export default function App() {
  const [originalData, setOriginalData] = useState(null);
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [globalFilter, setGlobalFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [sortBy, setSortBy] = useState({ key: null, dir: null });
  const [modifiedCells, setModifiedCells] = useState(new Set());
  const fileInputRef = useRef(null);

  const columns = ["Title", "Author", "Genre", "PublishedYear", "ISBN"];

  const handleFile = (file) => {
    if (!file) return;
    setLoading(true);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const rows = results.data.map((r) => {
          const obj = {};
          columns.forEach((c) => {
            obj[c] = r[c] ?? "";
          });
          return obj;
        });
        setOriginalData(rows.map((r) => ({ ...r })));
        setData(rows);
        setPage(1);
        setModifiedCells(new Set());
        setLoading(false);
      },
    });
  };

  const generateFake = async (count = 10000) => {
    setLoading(true);
    const rows = Array.from({ length: count }, () => ({
      Title: faker.lorem.words(faker.number.int({ min: 2, max: 6 })),
      Author: `${faker.person.firstName()} ${faker.person.lastName()}`,
      Genre: faker.music.genre(),
      PublishedYear: String(faker.date.between({ from: "1900-01-01", to: "2024-12-31" }).getFullYear()),
      ISBN: faker.number.int({ min: 1e12, max: 9e12 }).toString(),
    }));
    await new Promise((r) => setTimeout(r, 200));
    setOriginalData(rows.map((r) => ({ ...r })));
    setData(rows);
    setPage(1);
    setModifiedCells(new Set());
    setLoading(false);
  };

  const saveEdit = (rowIndex, col, value) => {
    setData((prev) => {
      const copy = prev.map((r) => ({ ...r }));
      copy[rowIndex][col] = value;
      return copy;
    });
    if (!originalData) return;
    const originalVal = originalData[rowIndex]?.[col] ?? "";
    const key = `${rowIndex}_${col}`;
    setModifiedCells((prev) => {
      const next = new Set(prev);
      if (value !== originalVal) next.add(key);
      else next.delete(key);
      return next;
    });
  };

  const resetAll = () => {
    if (!originalData) return;
    setData(originalData.map((r) => ({ ...r })));
    setModifiedCells(new Set());
  };

  const downloadCSV = () => {
    if (!data || data.length === 0) return;
    const csv = Papa.unparse(data);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `books_edited_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const sortedFiltered = useMemo(() => {
    let rows = data || [];
    if (globalFilter) {
      const q = globalFilter.toLowerCase();
      rows = rows.filter((r) => columns.some((c) => String(r[c] ?? "").toLowerCase().includes(q)));
    }
    if (sortBy.key) {
      const { key, dir } = sortBy;
      rows = [...rows].sort((a, b) => {
        const va = a[key] ?? "";
        const vb = b[key] ?? "";
        if (!isNaN(Number(va)) && !isNaN(Number(vb))) {
          return dir === "asc" ? Number(va) - Number(vb) : Number(vb) - Number(va);
        }
        return dir === "asc" ? String(va).localeCompare(String(vb)) : String(vb).localeCompare(String(va));
      });
    }
    return rows;
  }, [data, globalFilter, sortBy]);

  const pageCount = Math.max(1, Math.ceil((sortedFiltered?.length ?? 0) / pageSize));

  const pageRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return sortedFiltered.slice(start, start + pageSize);
  }, [sortedFiltered, page, pageSize]);

  const toggleSort = (col) => {
    setSortBy((prev) => {
      if (prev.key !== col) return { key: col, dir: "asc" };
      if (prev.dir === "asc") return { key: col, dir: "desc" };
      return { key: null, dir: null };
    });
  };

  const Cell = ({ rowIndex, col, value }) => {
    const cellKey = `${rowIndex}_${col}`;
    const isModified = modifiedCells.has(cellKey);
    const [local, setLocal] = useState(value);
    useEffect(() => setLocal(value), [value]);
    return (
      <td className={`border px-2 py-1 whitespace-nowrap transition-colors duration-200 ${isModified ? "bg-yellow-100" : "bg-white"}`}>
        <input
          className="w-full bg-transparent outline-none focus:ring focus:ring-indigo-300 rounded px-1"
          value={local}
          onChange={(e) => setLocal(e.target.value)}
          onBlur={() => saveEdit(rowIndex, col, local)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
        />
      </td>
    );
  };

  return (
    <div className="min-h-screen p-6 bg-gradient-to-br from-indigo-50 to-slate-100">
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="max-w-7xl mx-auto">
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
          <h1 className="text-3xl font-bold text-indigo-700 drop-shadow-sm">📚 Book CSV Editor</h1>
          <div className="flex gap-2 flex-wrap">
            <button onClick={() => fileInputRef.current.click()} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-2xl shadow-md transition">Upload CSV</button>
            <input ref={fileInputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />

            <button onClick={() => generateFake(10000)} className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-2xl shadow-md transition">Generate 10,000 sample rows</button>

            <button onClick={downloadCSV} className="bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 rounded-2xl shadow-md transition">Download CSV</button>

            <button onClick={resetAll} disabled={!originalData} className="bg-red-500 hover:bg-red-600 disabled:opacity-50 text-white px-4 py-2 rounded-2xl shadow-md transition">Reset All Edits</button>
          </div>
        </header>

        <section className="mb-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <input placeholder="🔍 Search books..." value={globalFilter} onChange={(e) => setGlobalFilter(e.target.value)} className="px-4 py-2 rounded-xl shadow w-full sm:w-96 border focus:ring focus:ring-indigo-300" />
          <div className="text-sm text-slate-700">Rows: {data?.length ?? 0} | Page: {page} / {pageCount}</div>
          <div className="ml-auto flex items-center gap-2">
            <label className="text-sm">Page size:</label>
            <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} className="px-2 py-1 rounded-lg border shadow">
              {[25, 50, 100, 200].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </section>

        <div className="bg-white rounded-2xl shadow-lg overflow-auto border border-slate-200">
          {loading ? (
            <div className="p-10 text-center animate-pulse text-slate-500">Loading... please wait.</div>
          ) : (
            <table className="min-w-full table-auto">
              <thead>
                <tr className="bg-indigo-100 text-indigo-800">
                  <th className="border px-3 py-2">#</th>
                  {columns.map((c) => (
                    <th key={c} className="border px-3 py-2 text-left cursor-pointer select-none hover:bg-indigo-200 transition" onClick={() => toggleSort(c)}>
                      <div className="flex items-center gap-2">
                        <span>{c}</span>
                        {sortBy.key === c ? (sortBy.dir === 'asc' ? '▲' : '▼') : ''}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pageRows.length === 0 ? (
                  <tr><td className="p-4 text-center text-slate-500" colSpan={columns.length + 1}>No data to display</td></tr>
                ) : pageRows.map((row, i) => {
                  const globalIndex = (page - 1) * pageSize + i;
                  const rowModified = columns.some((c) => modifiedCells.has(`${globalIndex}_${c}`));
                  return (
                    <motion.tr key={globalIndex} className={`${rowModified ? 'bg-yellow-50' : ''} hover:bg-slate-50 transition`} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                      <td className="border px-3 py-1 text-sm text-slate-600">{globalIndex + 1}</td>
                      {columns.map((c) => (
                        <Cell key={c} rowIndex={globalIndex} col={c} value={row[c] ?? ''} />
                      ))}
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button className="px-4 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow transition" onClick={() => setPage(1)} disabled={page === 1}>First</button>
            <button className="px-4 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow transition" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>Prev</button>
            <button className="px-4 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow transition" onClick={() => setPage((p) => Math.min(pageCount, p + 1))} disabled={page === pageCount}>Next</button>
            <button className="px-4 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow transition" onClick={() => setPage(pageCount)} disabled={page === pageCount}>Last</button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-sm text-slate-600">Go to page:</span>
            <input type="number" className="w-20 px-2 py-1 border rounded-lg shadow" min={1} max={pageCount} value={page} onChange={(e) => { const v = Number(e.target.value || 1); if (v >= 1 && v <= pageCount) setPage(v); }} />
          </div>
        </div>

        <footer className="mt-8 text-center text-sm text-slate-500">✨ Enhanced with animations, hover effects, and modern UI. Click any cell to edit; press Enter or click outside to save. Modified cells are highlighted.</footer>
      </motion.div>
    </div>
  );
}
