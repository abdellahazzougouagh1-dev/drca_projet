import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock3, FileText, Handshake, ClipboardList, X } from 'lucide-react';
import api from '../api/axios';

const labels = {
  appel_offres: 'Appel d’offres',
  bon_commande: 'Bon de commande',
  convention: 'Convention',
  consultation: 'Consultation',
};
const icons = { appel_offres: FileText, bon_commande: ClipboardList, convention: Handshake, consultation: FileText };
const phaseLabels = {
  preparation: 'Préparation', commission: 'Ouverture des plis et analyse', consultation: 'Consultation',
  engagement: 'Engagement', liquidation: 'Liquidation', Ordonnancement: 'Ordonnancement',
};

function resumeUrl(draft) {
  if (draft.existing) {
    if (draft.type === 'appel_offres') return `/aoos/${draft.entity_id}`;
    const base = draft.type === 'convention' ? '/convention' : '/bons-commande';
    return `${base}?consultation_id=${encodeURIComponent(draft.entity_id)}&phase=consultation`;
  }
  const query = new URLSearchParams({ resumeDraft: '1' });
  if (draft.type === 'appel_offres') {
    return draft.entity_id ? `/aoos/${draft.entity_id}?${query}` : `/aoos/nouveau?${query}`;
  }
  if (draft.type === 'consultation') {
    const mode = draft.data?.formData?.mode_engagement || 'BC';
    query.set('mode', mode);
    return `/consultations/nouvelle?${query}`;
  }
  const base = draft.type === 'convention' ? '/convention' : '/bons-commande';
  if (draft.phase) query.set('phase', draft.phase);
  return `${base}?${query}`;
}

export default function WorkflowDraftResumePanel({ type = null, existingItems = [] }) {
  const [drafts, setDrafts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const refresh = async () => {
    try {
      const response = await api.get('/workflow-drafts');
      setDrafts(Array.isArray(response.data) ? response.data : []);
    } catch {
      setDrafts([]);
      setError('La reprise automatique est indisponible. Vérifiez que la migration des brouillons a été appliquée sur le serveur.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { refresh(); }, []);

  const ignoreDraft = async (draft) => {
    try {
      await api.delete(`/workflow-drafts/${draft.type}`);
      setDrafts((current) => current.filter((item) => item.type !== draft.type));
    } catch {
      // Keep the draft visible if the server could not remove it.
    }
  };

  const typeKey = type === 'aoo' ? 'appel_offres' : type === 'bc' ? 'bon_commande' : type;
  const savedDrafts = typeKey ? drafts.filter((draft) => draft.type === typeKey) : drafts;
  const savedEntityIds = new Set(savedDrafts.map((draft) => String(draft.entity_id || '')));
  const existingDrafts = type && Array.isArray(existingItems)
    ? existingItems
      .filter((item) => {
        const state = String(item.statut_dossier || item.statut || item.etat_avancement || '').toLowerCase();
        const isClosed = ['clôtur', 'clotur', 'termin', 'payé', 'paye', 'annul'].some((word) => state.includes(word));
        return item.id && !isClosed && !savedEntityIds.has(String(item.id));
      })
      .map((item) => ({
        id: `existing-${type}-${item.id}`,
        type: typeKey,
        entity_id: String(item.id),
        reference: item.num_aoo || item.numero_bc || item.numero_consultation || item.objet || item.objet_consultation || 'Dossier en cours',
        phase: item.statut_dossier || item.statut || item.etat_avancement || 'En cours',
        updated_at: item.updated_at || item.created_at,
        existing: true,
      }))
    : [];
  const visibleDrafts = [...savedDrafts, ...existingDrafts];
  if (loading || (visibleDrafts.length === 0 && !error)) return null;

  return (
    <section className="mb-6 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-white p-5 shadow-sm sm:p-6">
      <div className="mb-4 flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700"><Clock3 size={20} /></span>
        <div>
          <h2 className="font-bold text-slate-900">Reprendre votre travail</h2>
          <p className="mt-1 text-sm text-slate-600">Vos brouillons sont sauvegardés sur votre compte.</p>
        </div>
      </div>
      {error && <p role="alert" className="mb-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      <div className="grid gap-3 lg:grid-cols-2">
        {visibleDrafts.map((draft) => {
          const Icon = icons[draft.type] || FileText;
          return (
            <article key={draft.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex min-w-0 items-start gap-3">
                <Icon size={18} className="mt-0.5 shrink-0 text-blue-700" />
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">{labels[draft.type] || draft.type}</p>
                  <p className="truncate text-sm text-slate-600">{draft.reference || 'Nouveau dossier'} · {phaseLabels[draft.phase] || draft.phase || 'En cours'}</p>
                  <p className="mt-1 text-xs text-slate-400">{draft.updated_at ? `Modifié le ${new Date(draft.updated_at).toLocaleString('fr-FR')}` : 'Dossier déjà enregistré'}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => navigate(resumeUrl(draft))} className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-800">Reprendre</button>
                <button type="button" onClick={() => ignoreDraft(draft)} title="Supprimer ce brouillon" aria-label="Supprimer ce brouillon" className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-700"><X size={17} /></button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
