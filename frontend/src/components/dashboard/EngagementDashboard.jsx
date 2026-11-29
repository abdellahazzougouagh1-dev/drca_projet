import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, CalendarDays, Search, X, SlidersHorizontal, RotateCcw, FileSpreadsheet, Eye, Edit3 } from 'lucide-react';
import api from '../../api/axios';
import WorkflowDraftResumePanel from '../WorkflowDraftResumePanel';
import { exportRegistreConsultationsExcel } from '../../utils/exportRegistreExcel';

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
const statusOf = (item) => item?.statut_dossier || item?.statut || item?.etat_avancement || '';

export default function EngagementDashboard({ type, embedded = false, itemsData }) {
  const navigate = useNavigate();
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
  const [exporting, setExporting] = useState(false);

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
  const statuses = useMemo(() => [...new Set(items.map(statusOf).filter(Boolean).map(String))].sort((a, b) => a.localeCompare(b, 'fr')), [items]);
  const shown = useMemo(() => items.filter((item) => {
    const needle = search.trim().toLocaleLowerCase('fr');
    const matchesText = !needle || [value(item, config.ref), item[config.object], value(item, config.phase)]
      .some((v) => String(v || '').toLocaleLowerCase('fr').includes(needle));
    return matchesText && (!phaseFilter || String(value(item, config.phase) || '') === phaseFilter) && (!statusFilter || String(statusOf(item)) === statusFilter) && (!yearFilter || String(yearOf(item)) === yearFilter);
  }), [items, search, phaseFilter, statusFilter, yearFilter, config]);
  const pageSize = 10;
  const visibleRows = type === 'aoo' ? shown.slice(page * pageSize, (page + 1) * pageSize) : shown;
  const pageCount = Math.max(1, Math.ceil(shown.length / pageSize));
  const clearFilters = () => { setSearch(''); setPhaseFilter(''); setStatusFilter(''); setYearFilter(''); setPage(0); };
  useEffect(() => { setPage(0); }, [search, phaseFilter, statusFilter, yearFilter]);
  const getItemRoute = (item) => type === 'aoo'
    ? `/aoos/${item.id}`
    : `${type === 'convention' ? '/convention' : '/bons-commande'}?consultation_id=${item.id}&phase=consultation`;
  const handleExport = async () => {
    setExporting(true);
    try {
      const rows = shown.map((item) => ({
        reference: value(item, config.ref) || '-',
        annee: yearOf(item) || '-',
        objet: item[config.object] || '-',
        mode_engagement: type === 'aoo' ? "Appel d'offres" : type === 'bc' ? 'Bon de commande' : (item.mode_engagement || 'Convention'),
        budget_ttc: Number(itemAmount(item, config)) || 0,
        statut: value(item, config.phase) || item.statut || '-',
      }));
      const procedure = type === 'aoo' ? 'Appels_Offres' : type === 'bc' ? 'Bons_Commande' : 'Conventions';
      await exportRegistreConsultationsExcel({ procedure, exercice: yearFilter || 'TOUS', search: search.trim(), rows });
    } finally {
      setExporting(false);
    }
  };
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
      <header className={`${embedded ? 'mt-0' : 'mt-4'} flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-3`}>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.16em] text-blue-700">Pilotage opérationnel</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold sm:text-2xl">{type === 'aoo' ? "Appels d'offres" : config.title}</h1>
            <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-800">{shown.length} dossier(s)</span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">{type === 'aoo' ? 'Suivi et pilotage des appels d’offres' : 'Suivi des dossiers en cours.'}</p>
        </div>
        <button type="button" onClick={handleExport} disabled={exporting} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white shadow-md transition hover:bg-emerald-800 disabled:opacity-60 sm:text-sm">
          <FileSpreadsheet size={17} /> {exporting ? 'Génération…' : 'Télécharger Excel'}
        </button>
      </header>

      {!embedded && <WorkflowDraftResumePanel type={type} existingItems={items} />}

      {error && <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}
      <section className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
        <label className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-slate-500"><CalendarDays size={15} className="text-blue-600" /><span className="text-[11px] font-semibold">Exercice</span><select value={yearFilter} onChange={(e) => { setYearFilter(e.target.value); setPage(0); }} className="max-w-32 bg-transparent text-xs font-semibold text-slate-800 outline-none"><option value="">Tous</option>{years.map((year) => <option key={year} value={year}>{year}</option>)}</select></label>
        <label className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-slate-500"><SlidersHorizontal size={14} /><span className="text-[11px] font-semibold">Phase</span><select value={phaseFilter} onChange={(e) => { setPhaseFilter(e.target.value); setPage(0); }} className="max-w-40 bg-transparent text-xs font-semibold text-slate-800 outline-none"><option value="">Toutes</option>{phases.map(({ name }) => <option key={name} value={name}>{labelize(name)}</option>)}</select></label>
        <label className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-slate-500"><span className="text-[11px] font-semibold">Statut</span><select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }} className="max-w-40 bg-transparent text-xs font-semibold text-slate-800 outline-none"><option value="">Tous</option>{statuses.map((status) => <option key={status} value={status}>{labelize(status)}</option>)}</select></label>
        <label className="flex min-w-40 flex-1 items-center gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-slate-500"><Search size={15} /><input value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} placeholder="Référence ou objet" className="min-w-0 flex-1 bg-transparent text-xs outline-none" /></label>
        <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800"><RotateCcw size={13} /> Réinitialiser</button>
      </section>

      <section className={`${type === 'aoo' ? 'mt-3 rounded-xl' : 'mt-6 rounded-2xl'} overflow-hidden border border-slate-200 bg-white shadow-sm`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-white to-emerald-50/60 px-4 py-3">
          <div><h2 className="text-sm font-bold text-slate-900">{config.title}</h2><p className="mt-0.5 text-[11px] text-slate-500">{shown.length} dossier(s) affiché(s) sur {items.length}</p></div>
        </div>
        <div className="overflow-x-auto"><table className="w-full min-w-[1000px] text-left text-xs"><thead className="border-b-2 border-emerald-600 bg-[#101b2d] text-[10px] font-bold uppercase tracking-wider text-white"><tr>{['Réf. consultation', 'Année', 'Objet', "Mode d’engagement", 'Budget TTC', 'Statut', 'Actions'].map((h) => <th key={h} className={`px-4 py-3 ${h === 'Budget TTC' ? 'text-right' : ''}`}>{h}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{visibleRows.map((item) => <tr key={item.id} className="transition-colors odd:bg-white even:bg-slate-50/40 hover:bg-emerald-50/70"><td className="whitespace-nowrap px-4 py-4 font-mono text-xs font-bold text-slate-900">{value(item, config.ref) || '—'}</td><td className="px-4 py-4 text-slate-600">{yearOf(item) || '—'}</td><td className="max-w-[420px] px-4 py-4 font-medium text-slate-800" title={item[config.object]}><span className="line-clamp-2">{item[config.object] || '—'}</span></td><td className="px-4 py-4"><span className="inline-flex whitespace-nowrap rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-[10px] font-bold uppercase text-violet-700">{type === 'aoo' ? "Appel d’offres" : type === 'bc' ? 'Bon de commande' : labelize(item.mode_engagement || 'Convention')}</span></td><td className="whitespace-nowrap px-4 py-4 text-right font-mono font-bold tabular-nums text-slate-900">{money(itemAmount(item, config))}</td><td className="px-4 py-4"><span className="inline-flex max-w-48 truncate rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-semibold uppercase text-slate-700" title={labelize(statusOf(item))}>{labelize(statusOf(item)) || '—'}</span></td><td className="whitespace-nowrap px-4 py-4"><div className="flex items-center gap-2"><button type="button" title="Voir les détails" aria-label="Voir les détails" onClick={() => setSelected(item)} className="rounded-lg bg-emerald-50 p-2 text-emerald-700 hover:bg-emerald-100"><Eye size={15} /></button><button type="button" title="Ouvrir le dossier" aria-label="Ouvrir le dossier" onClick={() => navigate(getItemRoute(item))} className="rounded-lg bg-amber-50 p-2 text-amber-700 hover:bg-amber-100"><Edit3 size={15} /></button></div></td></tr>)}{!loading && !shown.length && <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">Aucun dossier ne correspond aux filtres.</td></tr>}</tbody></table></div>
        {shown.length > pageSize && <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3"><span className="text-[11px] text-slate-500">Page {page + 1} sur {pageCount}</span><div className="flex gap-1"><button type="button" onClick={() => setPage(Math.max(0, page - 1))} disabled={page === 0} className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold disabled:opacity-40">Précédent</button><button type="button" onClick={() => setPage(Math.min(pageCount - 1, page + 1))} disabled={page >= pageCount - 1} className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold disabled:opacity-40">Suivant</button></div></div>}
      </section>
    </div>
    {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" onClick={() => setSelected(null)}><section role="dialog" aria-modal="true" className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}><header className="flex items-start justify-between border-b border-slate-100 p-5"><div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Détail du dossier</p><h2 className="mt-1 text-xl font-bold">{value(selected, config.ref) || '—'}</h2><p className="mt-1 text-sm text-slate-500">{selected[config.object] || '—'}</p></div><button onClick={() => setSelected(null)} aria-label="Fermer" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={18} /></button></header><div className="grid gap-3 p-5 sm:grid-cols-2">{detailEntries.map(([key, entryValue]) => <div key={key} className="rounded-lg bg-slate-50 p-3"><p className="text-xs font-medium text-slate-500">{labelize(key)}</p><p className="mt-1 break-words text-sm font-semibold">{String(key).startsWith('date_') ? date(entryValue) : String(key).toLowerCase().includes('montant') || ['budget', 'prix_reference'].includes(key) ? money(entryValue) : String(entryValue)}</p></div>)}</div><footer className="flex items-center justify-between border-t border-slate-100 p-5 text-xs text-slate-400"><span><CalendarDays size={14} className="mr-1 inline" />Mis à jour : {date(selected.updated_at)}</span><span>ID {selected.id}</span></footer></section></div>}
  </main>;
}
