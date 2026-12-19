import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowDown, ArrowUp, Loader2, Plus, Trash2 } from "lucide-react";
import {
  fetchParfumeurPrices,
  saveParfumeurPrices,
  PARFUMEUR_QUERY_KEY,
  type ParfumeurPrices,
  type PerfumeSize,
} from "@/lib/api";

export const Route = createFileRoute("/adminpannel/parfumeur")({ component: AdminParfumeur });

// Prices stay strings while editing so the field can be cleared and retyped.
type Row = { id: number; label: string; price: string };

let nextId = 0;
const toRows = (items: PerfumeSize[]): Row[] =>
  items.map((s) => ({ id: nextId++, label: s.label, price: String(s.price) }));
const fromRows = (rows: Row[]): PerfumeSize[] =>
  rows.map((r) => ({ label: r.label.trim(), price: Number(r.price) }));

function AdminParfumeur() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: PARFUMEUR_QUERY_KEY,
    queryFn: fetchParfumeurPrices,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl">Devenir Parfumeur</h1>
        <p className="text-sm text-muted-foreground mt-1">Mesures et prix affichés sur la page.</p>
      </div>
      {isLoading && <Loader2 className="w-6 h-6 animate-spin text-primary mx-auto" />}
      {error && !data && (
        <div className="text-sm text-destructive">
          Impossible de charger les prix.{" "}
          <button onClick={() => refetch()} className="underline">Réessayer</button>
        </div>
      )}
      {data && <PricesForm initial={data} />}
    </div>
  );
}

function PricesForm({ initial }: { initial: ParfumeurPrices }) {
  const qc = useQueryClient();
  const [huiles, setHuiles] = useState(() => toRows(initial.huiles));
  const [bouteilles, setBouteilles] = useState(() => toRows(initial.bouteilles));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const change = (setter: (rows: Row[]) => void) => (rows: Row[]) => {
    setMessage(null);
    setter(rows);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const value = { huiles: fromRows(huiles), bouteilles: fromRows(bouteilles) };
      await saveParfumeurPrices(value);
      qc.setQueryData(PARFUMEUR_QUERY_KEY, value);
      setMessage({ ok: true, text: "Prix enregistrés." });
    } catch (err) {
      const detail = (err as { message?: string } | null)?.message ?? "erreur inconnue";
      setMessage({ ok: false, text: `Échec de l'enregistrement : ${detail}` });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      <fieldset disabled={saving} className="grid lg:grid-cols-2 gap-6 items-start">
        <RowsEditor title="Huile de Parfum" placeholder="Ex : 125ml" rows={huiles} onChange={change(setHuiles)} />
        <RowsEditor title="Bouteille Vide" placeholder="Ex : Flacon 50ml" rows={bouteilles} onChange={change(setBouteilles)} />
      </fieldset>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={saving}
          className="px-8 py-3 rounded-full bg-gradient-gold text-primary-foreground font-medium shadow-gold disabled:opacity-50 flex items-center gap-2">
          {saving && <Loader2 className="w-4 h-4 animate-spin" />} Enregistrer
        </button>
        {message && (
          <p role="status" className={`text-sm ${message.ok ? "text-primary" : "text-destructive"}`}>{message.text}</p>
        )}
      </div>
    </form>
  );
}

function RowsEditor({ title, placeholder, rows, onChange }: {
  title: string; placeholder: string; rows: Row[]; onChange: (rows: Row[]) => void;
}) {
  const update = (id: number, patch: Partial<Row>) =>
    onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const move = (i: number, by: number) => {
    const next = [...rows];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
  };
  const iconBtn = "w-8 h-8 shrink-0 rounded-full glass flex items-center justify-center disabled:opacity-30";
  const field = "rounded-lg bg-noir border border-primary/20 text-sm";

  return (
    <section className="glass gold-border rounded-2xl p-4 md:p-6 space-y-3">
      <h2 className="font-display text-xl">{title}</h2>
      {rows.map((r, i) => (
        <div key={r.id} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <input required pattern=".*\S.*" aria-label="Mesure" placeholder={placeholder} value={r.label}
            onChange={(e) => update(r.id, { label: e.target.value })}
            className={`${field} w-full sm:w-auto sm:flex-1 min-w-0 px-3 py-2 focus:outline-none focus:border-primary`} />
          <div className={`${field} w-28 shrink-0 flex items-center gap-1 px-3 py-2 focus-within:border-primary`}>
            <input required type="number" min="0" step="any" aria-label="Prix en DH" placeholder="Prix" value={r.price}
              onChange={(e) => update(r.id, { price: e.target.value })}
              className="w-full bg-transparent focus:outline-none" />
            <span className="text-xs text-muted-foreground">DH</span>
          </div>
          <div className="flex gap-1 ml-auto">
            <button type="button" title="Monter" aria-label="Monter" disabled={i === 0} onClick={() => move(i, -1)}
              className={`${iconBtn} hover:text-primary`}><ArrowUp className="w-3.5 h-3.5" /></button>
            <button type="button" title="Descendre" aria-label="Descendre" disabled={i === rows.length - 1} onClick={() => move(i, 1)}
              className={`${iconBtn} hover:text-primary`}><ArrowDown className="w-3.5 h-3.5" /></button>
            <button type="button" title="Supprimer" aria-label="Supprimer" onClick={() => onChange(rows.filter((x) => x.id !== r.id))}
              className={`${iconBtn} hover:text-destructive`}><Trash2 className="w-3.5 h-3.5" /></button>
          </div>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...rows, { id: nextId++, label: "", price: "" }])}
        className="px-4 py-2 rounded-full glass border border-primary/30 text-primary text-sm flex items-center gap-2 hover:bg-primary/10 transition">
        <Plus className="w-4 h-4" /> Ajouter une mesure
      </button>
    </section>
  );
}
