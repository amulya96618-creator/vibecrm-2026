import React, { useEffect, useState } from 'react';
import { Sparkles, Copy, Save, Info } from 'lucide-react';
import { api } from '../api.js';

export function AiHelperPage({ onToast }) {
  const [leads, setLeads] = useState([]);
  const [selectedLeadId, setSelectedLeadId] = useState('');
  const [channel, setChannel] = useState('email');
  const [tone, setTone] = useState('professional');
  const [aiStatus, setAiStatus] = useState(null);
  const [result, setResult] = useState(null);
  const [draftText, setDraftText] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/ai/status').then(setAiStatus).catch(() => {});
    api.get('/leads')
      .then((res) => {
        const list = res.leads || [];
        setLeads(list);
        if (list.length > 0) setSelectedLeadId(String(list[0].id));
      })
      .catch(() => {});
  }, []);

  async function generate(action) {
    if (!selectedLeadId) {
      onToast('Select a lead first.', 'error');
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const res =
        action === 'summarize'
          ? await api.post('/ai/summarize-lead', { lead_id: Number(selectedLeadId) })
          : await api.post('/ai/draft-followup', {
              lead_id: Number(selectedLeadId),
              channel,
              tone,
            });
      setResult(res);
      setDraftText(res.content);
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function saveAsActivity() {
    if (!selectedLeadId || !draftText.trim()) return;
    try {
      await api.post('/activities', {
        entity_type: 'lead',
        entity_id: Number(selectedLeadId),
        lead_id: Number(selectedLeadId),
        activity_type: 'AI Draft',
        summary: 'AI-assisted note saved after human review',
        details: draftText.trim(),
      });
      onToast('Saved to lead interaction history.');
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  async function copyDraft() {
    await navigator.clipboard.writeText(draftText);
    onToast('Copied to clipboard.');
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">AI Sales Helper</h1>
        <p className="text-sm text-slate-500">
          Summarise any lead or draft a tailored follow-up message for human review before sending.
        </p>
      </div>

      {aiStatus && (
        <div className="flex items-start gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
          <div>
            <p className="font-semibold">Active mode: {aiStatus.providerLabel}</p>
            <p className="text-xs text-indigo-700">{aiStatus.note}</p>
          </div>
        </div>
      )}

      <div className="card space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-1">
            <label className="label">Select Lead</label>
            <select
              className="input"
              value={selectedLeadId}
              onChange={(e) => setSelectedLeadId(e.target.value)}
            >
              {leads.length === 0 && <option value="">No leads available</option>}
              {leads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title} — {l.contact_name} ({l.status})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Message Channel</label>
            <select className="input" value={channel} onChange={(e) => setChannel(e.target.value)}>
              <option value="email">Email</option>
              <option value="whatsapp">WhatsApp</option>
            </select>
          </div>
          <div>
            <label className="label">Tone</label>
            <select className="input" value={tone} onChange={(e) => setTone(e.target.value)}>
              <option value="professional">Professional</option>
              <option value="friendly">Friendly</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => generate('summarize')} className="btn-primary" disabled={loading || !selectedLeadId}>
            <Sparkles className="h-4 w-4" />
            {loading ? 'Working...' : 'Summarise Lead'}
          </button>
          <button type="button" onClick={() => generate('draft')} className="btn-secondary" disabled={loading || !selectedLeadId}>
            Draft Follow-up Message
          </button>
        </div>
      </div>

      {result && (
        <div className="card space-y-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                {result.providerLabel}
              </span>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                Review before sending
              </span>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={copyDraft} className="btn-secondary py-1.5 text-xs">
                <Copy className="h-3.5 w-3.5" /> Copy
              </button>
              <button type="button" onClick={saveAsActivity} className="btn-primary py-1.5 text-xs">
                <Save className="h-3.5 w-3.5" /> Save to Lead History
              </button>
            </div>
          </div>

          <textarea
            rows={10}
            className="input font-sans leading-relaxed"
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            aria-label="Editable AI draft output"
          />
          <p className="text-xs text-slate-500">
            You can edit the generated text directly above before copying or saving it to the lead&apos;s timeline.
          </p>
        </div>
      )}
    </div>
  );
}
