'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://ngkgvcdohgbzarabzosu.supabase.co",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5na2d2Y2RvaGdiemFyYWJ6b3N1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc3ODg5NzcsImV4cCI6MjExMzM2NDk3N30.ydZUVeKhmlSdjClSxefrkgkNGUnpnG7c-k-ZpGXJkh4"
);

export default function CRMDashboard() {
  const [contacts, setContacts] = useState<any[]>([]);
  const [links, setLinks] = useState<any[]>([]);
  const [interactions, setInteractions] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'contacts' | 'reviews' | 'rules'>('contacts');

  useEffect(() => {
    async function loadData() {
      const [cRes, lRes, iRes, rRes] = await Promise.all([
        supabase.from('contact').select('*').order('created_at', { ascending: false }),
        supabase.from('contact_source_link').select('*'),
        supabase.from('interaction').select('*'),
        supabase.from('identity_review_queue').select('*'),
      ]);
      setContacts(cRes.data || []);
      setLinks(lRes.data || []);
      setInteractions(iRes.data || []);
      setReviews(rRes.data || []);
      setLoading(false);
    }
    loadData();
  }, []);

  const totalRevenue = interactions.reduce((acc, i) => acc + (Number(i.amount_eur) || 0), 0);

  const filteredContacts = contacts.filter((c) => {
    const q = search.toLowerCase();
    return (
      (c.first_name || '').toLowerCase().includes(q) ||
      (c.last_name || '').toLowerCase().includes(q) ||
      (c.email_norm || '').toLowerCase().includes(q) ||
      (c.phone_norm || '').toLowerCase().includes(q) ||
      (c.city || '').toLowerCase().includes(q)
    );
  });

  const ruleCounts = links.reduce((acc: Record<string, number>, l) => {
    acc[l.match_method] = (acc[l.match_method] || 0) + 1;
    return acc;
  }, {});

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 p-6 md:p-10 font-sans">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">
              Clínica Dental Sonrisa — CRM
            </h1>
            <p className="text-sm text-slate-500">
              Single Source of Truth · Identity Resolution en directo desde Supabase
            </p>
          </div>
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 w-fit">
            ● Live Data Connected
          </span>
        </header>

        {/* KPI Cards */}
        <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-200">
            <p className="text-xs font-medium text-slate-500 uppercase">Contactos Únicos</p>
            <p className="text-2xl font-bold mt-1">{loading ? '...' : contacts.length}</p>
          </div>
          <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-200">
            <p className="text-xs font-medium text-slate-500 uppercase">Registros Enlazados</p>
            <p className="text-2xl font-bold mt-1">{loading ? '...' : links.length}</p>
          </div>
          <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-200">
            <p className="text-xs font-medium text-slate-500 uppercase">Facturación Total</p>
            <p className="text-2xl font-bold mt-1 text-emerald-700">
              {loading ? '...' : `${totalRevenue.toLocaleString('es-ES')} €`}
            </p>
          </div>
          <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-200">
            <p className="text-xs font-medium text-slate-500 uppercase">Cola de Revisión</p>
            <p className="text-2xl font-bold mt-1 text-amber-600">
              {loading ? '...' : reviews.length}
            </p>
          </div>
        </section>

        {/* Navigation Tabs */}
        <div className="flex gap-2 border-b border-slate-200">
          <button
            onClick={() => setTab('contacts')}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition ${
              tab === 'contacts'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            Contactos ({contacts.length})
          </button>
          <button
            onClick={() => setTab('reviews')}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition ${
              tab === 'reviews'
                ? 'border-amber-500 text-amber-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            Revisión Manual ({reviews.length})
          </button>
          <button
            onClick={() => setTab('rules')}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition ${
              tab === 'rules'
                ? 'border-emerald-600 text-emerald-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            Reglas de Matching
          </button>
        </div>

        {/* Tab 1: Contacts */}
        {tab === 'contacts' && (
          <section className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-200">
              <input
                type="text"
                placeholder="Buscar por nombre, email, teléfono o ciudad..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full md:w-96 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600 font-medium border-b border-slate-200">
                  <tr>
                    <th className="p-3">Nombre</th>
                    <th className="p-3">Email normalizado</th>
                    <th className="p-3">Teléfono</th>
                    <th className="p-3">Ciudad</th>
                    <th className="p-3">Etapa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredContacts.slice(0, 50).map((c) => (
                    <tr key={c.contact_id} className="hover:bg-slate-50">
                      <td className="p-3 font-medium">
                        {c.first_name} {c.last_name || ''}
                      </td>
                      <td className="p-3 text-slate-600">{c.email_norm || '—'}</td>
                      <td className="p-3 text-slate-600">{c.phone_norm || '—'}</td>
                      <td className="p-3 text-slate-600">{c.city || '—'}</td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                            c.lifecycle_stage === 'customer'
                              ? 'bg-emerald-100 text-emerald-800'
                              : c.lifecycle_stage === 'patient'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {c.lifecycle_stage}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filteredContacts.length > 50 && (
              <p className="p-3 text-xs text-slate-500 bg-slate-50 border-t border-slate-200">
                Mostrando los primeros 50 de {filteredContacts.length} contactos. Usa el buscador para filtrar.
              </p>
            )}
          </section>
        )}

        {/* Tab 2: Review Queue */}
        {tab === 'reviews' && (
          <section className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600 font-medium border-b border-slate-200">
                  <tr>
                    <th className="p-3">Fuente</th>
                    <th className="p-3">ID Registro</th>
                    <th className="p-3">Motivo de revisión</th>
                    <th className="p-3">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reviews.map((r) => (
                    <tr key={r.review_id} className="hover:bg-slate-50">
                      <td className="p-3 font-mono text-xs">{r.source_name}</td>
                      <td className="p-3 font-mono text-xs">{r.source_row_id}</td>
                      <td className="p-3 text-slate-700">{r.reason}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Tab 3: Rules */}
        {tab === 'rules' && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Object.entries(ruleCounts).map(([rule, count]) => (
              <div
                key={rule}
                className="bg-white rounded-xl p-5 shadow-sm border border-slate-200 flex items-center justify-between"
              >
                <div>
                  <p className="font-mono text-sm font-semibold text-slate-800">{rule}</p>
                  <p className="text-xs text-slate-500 mt-0.5">Registros enlazados por esta regla</p>
                </div>
                <span className="text-2xl font-bold text-blue-600">{count}</span>
              </div>
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
