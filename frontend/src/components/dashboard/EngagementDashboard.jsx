import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, CalendarDays, Search, X, SlidersHorizontal, RotateCcw } from 'lucide-react';
import api from '../../api/axios';

const configs = {
  aoo: { title: "Suivi des appels d'offres", endpoint: '/aoos', key: 'aoo', ref: ['num_aoo', 'reference'], object: 'objet', amount: ['budget', 'prix_reference'], date: ['date_preparation', 'created_at'], phase: ['statut', 'etat_avancement'], details: ['reference', 'mode_passation', 'date_preparation', 'date_publication_fr', 'date_publication_ar', 'date_publication_portail', 'date_ouverture', 'heure_ouverture', 'budget', 'prix_reference', 'nombre_lots', 'numero_engagement', 'date_engagement'] },
  bc: { title: 'Suivi des bons de commande', endpoint: '/consultations?mode_engagement=BC', key: 'bc', ref: ['numero_bc', 'numero_consultation'], object: 'objet_consultation', amount: ['montant_engager_neuf', 'montant_estimatif_ht'], date: ['date_consultation', 'created_at'], phase: ['statut_dossier'], details: ['numero_bc', 'numero_consultation', 'numero_decision', 'annee', 'exercice_budgetaire', 'date_consultation', 'date_limite_devis', 'heure_limite_devis', 'mode_engagement', 'type_budget', 'montant_estimatif_ht', 'montant_engager_neuf', 'numero_engagement', 'delai_execution', 'statut_dossier'] },
  convention: { title: 'Suivi des conventions', endpoint: '/consultations?mode_engagement=CONVENTION', key: 'convention', ref: ['numero_consultation', 'numero_bc'], object: 'objet_consultation', amount: ['montant_engager_neuf', 'montant_estimatif_ht'], date: ['date_consultation', 'created_at'], phase: ['statut_dossier'], details: ['numero_consultation', 'numero_decision', 'annee', 'date_consultation', 'mode_engagement', 'type_budget', 'montant_estimatif_ht', 'montant_engager_neuf', 'delai_execution', 'statut_dossier'] },
};
const value = (item, keys) => keys.map((key) => item?.[key]).find((v) => v !== null && v !== undefined && v !== '');
const itemAmount = (item, config) => value(item, config.amount) ?? item?.budget?.montant_ttc ?? item?.budget?.montant_estimatif_ht;
const labelize = (s) => String(s || '').replaceAll('_', ' ');
const date = (v) => v ? new Date(v).toLocaleDateString('fr-FR') : '—';
const money = (v) => v === null || v === undefined || v === '' ? '—' : `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Number(v))} DH`;
const yearOf = (item) => item?.annee || item?.exercice_budgetaire || (item?.date_preparation ? String(item.date_preparation).slice(0, 4) : item?.date_consultation ? String(item.date_consultation).slice(0, 4) : '');

export default function EngagementDashboard({ type, embedded = false, itemsData }) {
  const config = configs[type] || configs.aoo;
  const [items, setItems] = useState(() => Array.isArray(itemsData) ? itemsData : []);
  const [loading, setLoading] = useState(() => !Array.isArray(itemsData));
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [phaseFilter, setPhaseFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [selected, setSelected] = useState(null);
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (Array.isArray(itemsData)) {
      setItems(itemsData);
      setLoading(false);
      setError('');
      setPage(0);
      return undefined;
    }
    let active = true;
    setLoading(true); setError('');
    api.get(config.endpoint).then(({ data }) => {
      const rows = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
      if (active) setItems(rows);
    }).catch(() => { if (active) setError('Impossible de charger les données du backend.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [config.endpoint, itemsData]);

  const phases = useMemo(() => {
    const counts = new Map();
    items.forEach((item) => {
      const name = value(item, config.phase);
      if (name) counts.set(String(name), (counts.get(String(name)) || 0) + 1);
    });
    return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fr'));
  }, [items, config]);
  const years = useMemo(() => [...new Set(items.map(yearOf).filter(Boolean).map(String))].sort((a, b) => b.localeCompare(a)), [items]);
  const statuses = useMemo(() => [...new Set(items.map((item) => item.statut).filter((status) => status !== null && status !== undefined && String(status).trim() !== '').map(String))].sort((a, b) => a.localeCompare(b, 'fr')), [items]);
  const shown = useMemo(() => items.filter((item) => {
    const needle = search.trim().toLocaleLowerCase('fr');
    const matchesText = !needle || [value(item, config.ref), item[config.object], value(item, config.phase)]
      .some((v) => String(v || '').toLocaleLowerCase('fr').includes(needle));
    return matchesText && (!phaseFilter || String(value(item, config.phase) || '') === phaseFilter) && (!statusFilter || String(item.statut || '') === statusFilter) && (!yearFilter || String(yearOf(item)) === yearFilter);
  }), [items, search, phaseFilter, statusFilter, yearFilter, config]);
  const pageSize = 10;
  const visibleRows = type === 'aoo' ? shown.slice(page * pageSize, (page + 1) * pageSize) : shown;
  const pageCount = Math.max(1, Math.ceil(shown.length / pageSize));
  const clearFilters = () => { setSearch(''); setPhaseFilter(''); setStatusFilter(''); setYearFilter(''); setPage(0); };
  useEffect(() => { setPage(0); }, [search, phaseFilter, statusFilter, yearFilter]);
  const detailEntries = selected ? [
    ...config.details.map((key) => [key, selected[key]]),
    ...(selected.budget ? Object.entries(selected.budget).filter(([key]) => ['montant_estimatif_ht', 'montant_ttc', 'exercice_budgetaire', 'code_imputation'].includes(key)).map(([key, v]) => [`Budget · ${key}`, v]) : []),
    ...(selected.fournisseur ? [['Fournisseur', selected.fournisseur.raison_sociale || selected.fournisseur.nom]] : []),
    ...(type === 'aoo' && Array.isArray(selected.concurrents) ? [['Offres / concurrents enregistrés', selected.concurrents.length]] : []),
    ...(type === 'aoo' && Array.isArray(selected.lots) ? [['Lots enregistrés', selected.lots.length]] : []),
  ].filter(([, v]) => v !== null && v !== undefined && v !== '') : [];

  return <main className={`${embedded ? 'min-h-0 bg-transparent px-0 py-0' : 'min-h-screen bg-slate-50 px-4 py-6 sm:px-8'} text-slate-900`}>
    <div className={embedded && type === 'aoo' ? 'w-full max-w-none' : 'mx-auto max-w-7xl'}>
      {!embedded && <Link to="/dashboard" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-blue-700"><ArrowLeft size={16} /> Tableau de bord</Link>}
      <header className={`${type === 'aoo' ? `${embedded ? 'mt-0' : 'mt-4'} flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3` : `${embedded ? 'mt-0' : 'mt-5'} flex flex-wrap items-end justify-between gap-4`}`}><div><p className={`${type === 'aoo' ? 'text-[10px] font-bold uppercase tracking-[.16em] text-blue-700' : 'text-xs font-bold uppercase tracking-[.18em] text-blue-700'}`}>Pilotage opérationnel</p><h1 className={`${type === 'aoo' ? 'mt-1 text-xl font-bold sm:text-2xl' : 'mt-2 text-2xl font-bold sm:text-3xl'}`}>{type === 'aoo' ? "Appels d'offres" : config.title}</h1><p className={`${type === 'aoo' ? 'mt-0.5 text-xs text-slate-500' : 'mt-2 text-sm text-slate-500'}`}>{type === 'aoo' ? 'Suivi et pilotage des appels d’offres' : 'Phases et statuts issus des dossiers enregistrés.'}</p></div><span className={`${type === 'aoo' ? 'rounded-lg px-3 py-1.5 text-xs' : 'rounded-xl px-4 py-2 text-sm'} border border-slate-200 bg-white font-medium text-slate-500`}>Source : API {config.endpoint.split('?')[0]}</span></header>

      {error && <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}
      {type === 'aoo' && <section className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
        <label className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-slate-500"><CalendarDays size={15} className="text-blue-600" /><span className="text-[11px] font-semibold">Exercice</span><select value={yearFilter} onChange={(e) => { setYearFilter(e.target.value); setPage(0); }} className="max-w-32 bg-transparent text-xs font-semibold text-slate-800 outline-none"><option value="">Tous</option>{years.map((year) => <option key={year} value={year}>{year}</option>)}</select></label>
        <label className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-slate-500"><SlidersHorizontal size={14} /><span className="text-[11px] font-semibold">Phase</span><select value={phaseFilter} onChange={(e) => { setPhaseFilter(e.target.value); setPage(0); }} className="max-w-40 bg-transparent text-xs font-semibold text-slate-800 outline-none"><option value="">Toutes</option>{phases.map(({ name }) => <option key={name} value={name}>{labelize(name)}</option>)}</select></label>
        <label className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-slate-500"><span className="text-[11px] font-semibold">Statut</span><select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }} className="max-w-40 bg-transparent text-xs font-semibold text-slate-800 outline-none"><option value="">Tous</option>{statuses.map((status) => <option key={status} value={status}>{labelize(status)}</option>)}</select></label>
        <label className="flex min-w-40 flex-1 items-center gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-slate-500"><Search size={15} /><input value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} placeholder="Référence ou objet" className="min-w-0 flex-1 bg-transparent text-xs outline-none" /></label>
        <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800"><RotateCcw size={13} /> Réinitialiser</button>
      </section>}

      <section className={`${type === 'aoo' ? 'mt-3 rounded-xl' : 'mt-6 rounded-2xl'} overflow-hidden border border-slate-200 bg-white shadow-sm`}>
        <div className={`flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 ${type === 'aoo' ? 'bg-gradient-to-r from-white to-emerald-50/60 px-3 py-2.5' : 'bg-gradient-to-r from-white to-emerald-50/60 p-5'}`}>
          <div><h2 className="text-sm font-bold text-slate-900">{type === 'aoo' ? 'Suivi des appels d’offres' : 'Suivi individuel'}</h2><p className="mt-0.5 text-[11px] text-slate-500">{shown.length} dossier(s) affiché(s) sur {items.length}</p></div>
          {type !== 'aoo' && <div className="flex flex-wrap gap-2"><label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3"><Search size={15} className="text-slate-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Référence ou objet" className="w-44 py-2 text-sm outline-none" /></label><select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm"><option value="">Toutes les années</option>{years.map((year) => <option key={year} value={year}>{year}</option>)}</select><select value={phaseFilter} onChange={(e) => setPhaseFilter(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm"><option value="">Toutes les phases</option>{phases.map(({ name }) => <option key={name} value={name}>{labelize(name)}</option>)}</select></div>}
        </div>
        <div className="overflow-x-auto"><table className={`w-full text-left ${type === 'aoo' ? 'min-w-[900px] text-xs' : 'min-w-[950px] text-sm'}`}><thead className={`border-b border-emerald-100 bg-[#eef7f3] font-bold text-emerald-900 ${type === 'aoo' ? 'text-[10px] uppercase tracking-wider' : 'text-xs uppercase tracking-wide'}`}><tr>{['Référence', 'Objet', ...(type === 'bc' || type === 'convention' ? ['Fournisseur / partenaire'] : []), 'Montant', 'Date', 'Phase actuelle', ...(type === 'aoo' ? ['Statut'] : []), ...(type === 'aoo' ? ['Action'] : [''])].map((h, index) => <th key={`${h}-${index}`} className={`${type === 'aoo' ? 'px-3 py-2' : 'px-5 py-3'} ${h === 'Montant' ? 'text-right' : ''}`}>{h}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{visibleRows.map((item) => <tr key={item.id} className={`group transition-colors ${type === 'aoo' ? 'odd:bg-white even:bg-slate-50/40 hover:bg-emerald-50' : 'hover:bg-slate-50'}`}><td className={`${type === 'aoo' ? 'px-3 py-2' : 'px-5 py-4'} whitespace-nowrap font-mono font-semibold text-blue-800`}>{value(item, config.ref) || '—'}</td><td className={`${type === 'aoo' ? 'max-w-[260px] px-3 py-2' : 'max-w-sm px-5 py-4'} truncate text-slate-800`} title={item[config.object]}>{item[config.object] || '—'}</td>{(type === 'bc' || type === 'convention') && <td className="px-5 py-4 text-slate-700">{item.fournisseur?.raison_sociale || item.fournisseur?.nom || '—'}</td>}<td className={`${type === 'aoo' ? 'px-3 py-2 text-right' : 'px-5 py-4 text-right'} whitespace-nowrap font-semibold tabular-nums text-slate-800`}>{money(itemAmount(item, config))}</td><td className={`${type === 'aoo' ? 'px-3 py-2' : 'px-5 py-4'} whitespace-nowrap text-slate-600`}>{date(value(item, config.date))}</td><td className={`${type === 'aoo' ? 'px-3 py-2' : 'px-5 py-4'}`}><span className={`${type === 'aoo' ? 'max-w-48 px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'} inline-flex truncate rounded-full border border-blue-100 bg-blue-50 font-semibold text-blue-700`} title={labelize(value(item, config.phase))}>{labelize(value(item, config.phase)) || 'Non renseigné'}</span></td>{type === 'aoo' && <td className="px-3 py-2"><span className="inline-flex max-w-40 truncate rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-600" title={item.statut || ''}>{item.statut || '—'}</span></td>}<td className={`${type === 'aoo' ? 'px-3 py-2' : 'px-5 py-4'} whitespace-nowrap`}><button onClick={() => setSelected(item)} className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 shadow-sm transition hover:bg-emerald-700 hover:text-white">Détails <ArrowUpRight size={13} /></button></td></tr>)}{!loading && !shown.length && <tr><td colSpan={type === 'aoo' ? 7 : 7} className="px-4 py-8 text-center text-slate-500">Aucun dossier ne correspond aux filtres.</td></tr>}</tbody></table></div>
        {type === 'aoo' && shown.length > pageSize && <div className="flex items-center justify-between border-t border-slate-100 px-3 py-2"><span className="text-[11px] text-slate-500">Page {page + 1} sur {pageCount}</span><div className="flex gap-1"><button type="button" onClick={() => setPage(Math.max(0, page - 1))} disabled={page === 0} className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold disabled:opacity-40">Précédent</button><button type="button" onClick={() => setPage(Math.min(pageCount - 1, page + 1))} disabled={page >= pageCount - 1} className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold disabled:opacity-40">Suivant</button></div></div>}
      </section>
    </div>
    {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" onClick={() => setSelected(null)}><section role="dialog" aria-modal="true" className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}><header className="flex items-start justify-between border-b border-slate-100 p-5"><div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Détail du dossier</p><h2 className="mt-1 text-xl font-bold">{value(selected, config.ref) || '—'}</h2><p className="mt-1 text-sm text-slate-500">{selected[config.object] || '—'}</p></div><button onClick={() => setSelected(null)} aria-label="Fermer" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={18} /></button></header><div className="grid gap-3 p-5 sm:grid-cols-2">{detailEntries.map(([key, entryValue]) => <div key={key} className="rounded-lg bg-slate-50 p-3"><p className="text-xs font-medium text-slate-500">{labelize(key)}</p><p className="mt-1 break-words text-sm font-semibold">{String(key).startsWith('date_') ? date(entryValue) : String(key).toLowerCase().includes('montant') || ['budget', 'prix_reference'].includes(key) ? money(entryValue) : String(entryValue)}</p></div>)}</div><footer className="flex items-center justify-between border-t border-slate-100 p-5 text-xs text-slate-400"><span><CalendarDays size={14} className="mr-1 inline" />Mis à jour : {date(selected.updated_at)}</span><span>ID {selected.id}</span></footer></section></div>}
  </main>;
}
