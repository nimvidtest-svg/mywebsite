import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { CheckCircle2, Loader2, Plus, Trash2 } from "lucide-react";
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

const labelError = (r: Row) => (r.label.trim() ? null : "Mesure obligatoire");
const priceError = (r: Row) => {
  if (!r.price.trim()) return "Prix obligatoire";
  return Number(r.price) > 0 ? null : "Prix invalide";
};
const isInvalid = (rows: Row[]) => rows.length === 0 || rows.some((r) => labelError(r) || priceError(r));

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
  const [showErrors, setShowErrors] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const change = (setter: (rows: Row[]) => void) => (rows: Row[]) => {
    setMessage(null);
    setter(rows);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isInvalid(huiles) || isInvalid(bouteilles)) {
      flushSync(() => {
        setShowErrors(true);
        setMessage(
          huiles.length && bouteilles.length
            ? "Rien n'a été enregistré : complétez les champs en rouge."
            : "Rien n'a été enregistré : chaque liste doit avoir au moins une mesure.",
        );
      });
      formRef.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
      return;
    }
    setShowErrors(false);
    setMessage(null);
    setSaveError(null);
    setSaved(false);
    setDialogOpen(true);
  };

  const confirmSave = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      const value = { huiles: fromRows(huiles), bouteilles: fromRows(bouteilles) };
      await saveParfumeurPrices(value);
      qc.setQueryData(PARFUMEUR_QUERY_KEY, value);
      setSaved(true);
    } catch (err) {
      setSaveError((err as { message?: string } | null)?.message ?? "erreur inconnue");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="space-y-6">
      <fieldset disabled={saving} className="min-w-0 grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <RowsEditor title="Huile de Parfum" placeholder="Ex : 125ml" rows={huiles} showErrors={showErrors} onChange={change(setHuiles)} />
        <RowsEditor title="Bouteille Vide" placeholder="Ex : Flacon 50ml" rows={bouteilles} showErrors={showErrors} onChange={change(setBouteilles)} />
      </fieldset>
      <div className="sticky bottom-0 z-30 -mx-4 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-background/95 backdrop-blur border-t border-primary/15 flex flex-col-reverse gap-2 sm:static sm:mx-0 sm:p-0 sm:bg-transparent sm:border-0 sm:flex-row sm:items-center sm:gap-4">
        <button type="submit" disabled={saving}
          className="w-full sm:w-auto min-h-12 px-8 py-3 rounded-full bg-gradient-gold text-primary-foreground font-medium shadow-gold disabled:opacity-50 flex items-center justify-center gap-2">
          Enregistrer
        </button>
        {message && (
          <p role="status" className="text-sm text-center sm:text-left text-destructive">{message}</p>
        )}
      </div>

      <AlertDialog open={dialogOpen} onOpenChange={(open) => { if (!saving) setDialogOpen(open); }}>
        <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-3xl border-primary/30 shadow-gold">
          <AlertDialogHeader>
            {saved && <CheckCircle2 className="w-10 h-10 text-primary mx-auto sm:mx-0" />}
            <AlertDialogTitle className="font-display text-xl">
              {saved ? "Prix enregistrés" : "Enregistrer les modifications ?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {saved
                ? "La page Devenir Parfumeur est à jour."
                : "Les nouvelles mesures et les nouveaux prix seront visibles par vos clients."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {saveError && (
            <p role="alert" className="text-sm text-destructive">Échec de l'enregistrement : {saveError}</p>
          )}
          <AlertDialogFooter className="gap-2 sm:gap-0">
            {!saved && <AlertDialogCancel disabled={saving} className="min-h-11 mt-0 rounded-full">Annuler</AlertDialogCancel>}
            {/* One button for both steps, so keyboard focus survives the switch to "OK". */}
            <AlertDialogAction disabled={saving}
              onClick={(e) => {
                if (saved) return;
                e.preventDefault();
                confirmSave();
              }}
              className="min-h-11 rounded-full bg-gradient-gold text-primary-foreground">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />} {saved ? "OK" : "Confirmer"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}

function RowsEditor({ title, placeholder, rows, showErrors, onChange }: {
  title: string; placeholder: string; rows: Row[]; showErrors: boolean; onChange: (rows: Row[]) => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const [removeOpen, setRemoveOpen] = useState(false);
  // Kept after closing so the popup text doesn't change while it fades out.
  const [toRemove, setToRemove] = useState<Row | null>(null);
  const update = (id: number, patch: Partial<Row>) =>
    onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const add = () => {
    // Render now and focus within the tap itself, otherwise iOS won't open the keyboard.
    flushSync(() => onChange([...rows, { id: nextId++, label: "", price: "" }]));
    listRef.current?.lastElementChild?.querySelector("input")?.focus();
  };
  // text-base on phones: iOS zooms the page when a focused input is under 16px.
  const field = "min-h-11 rounded-lg bg-noir border text-base sm:text-sm";
  const border = (error: string | null) => (error ? "border-destructive" : "border-primary/20");

  return (
    <section className="min-w-0 glass gold-border rounded-2xl p-4 md:p-6 space-y-4">
      <h2 className="font-display text-xl">{title}</h2>
      <div ref={listRef} className="space-y-4 sm:space-y-3">
        {rows.map((r) => {
          const lErr = showErrors ? labelError(r) : null;
          const pErr = showErrors ? priceError(r) : null;
          return (
            <div key={r.id} className="border-b border-primary/10 pb-4 last:border-0 last:pb-0 sm:border-0 sm:pb-0">
              <div className="flex items-center gap-2">
                <input aria-label="Mesure" aria-invalid={!!lErr} placeholder={placeholder} value={r.label}
                  autoComplete="off" enterKeyHint="next"
                  onChange={(e) => update(r.id, { label: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    e.currentTarget.parentElement?.querySelector<HTMLInputElement>("input[type=number]")?.focus();
                  }}
                  className={`${field} ${border(lErr)} scroll-mt-24 scroll-mb-40 flex-1 min-w-0 px-2 sm:px-3 py-2 focus:outline-none focus:border-primary`} />
                <div className={`${field} ${border(pErr)} w-20 min-[360px]:w-24 sm:w-28 shrink-0 flex items-center gap-1 px-2 sm:px-3 focus-within:border-primary`}>
                  <input type="number" inputMode="decimal" min="0" step="any" aria-label="Prix en DH" aria-invalid={!!pErr}
                    placeholder="Prix" value={r.price} enterKeyHint="done"
                    onChange={(e) => update(r.id, { price: e.target.value })}
                    className="scroll-mt-24 scroll-mb-40 w-full min-w-0 py-2 bg-transparent focus:outline-none" />
                  <span className="text-xs text-muted-foreground">DH</span>
                </div>
                <button type="button" title="Supprimer" aria-label="Supprimer" onClick={() => { setToRemove(r); setRemoveOpen(true); }}
                  className="w-11 h-11 sm:w-9 sm:h-9 shrink-0 rounded-full glass flex items-center justify-center hover:text-destructive">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              {(lErr || pErr) && (
                <p className="text-xs text-destructive mt-1.5">{[lErr, pErr].filter(Boolean).join(" · ")}</p>
              )}
            </div>
          );
        })}
      </div>
      {rows.length === 0 && (
        <p className={`text-sm ${showErrors ? "text-destructive" : "text-muted-foreground"}`}>Ajoutez au moins une mesure.</p>
      )}
      <button type="button" onClick={add}
        className="w-full sm:w-auto min-h-11 px-4 py-2 rounded-full glass border border-primary/30 text-primary text-sm flex items-center justify-center gap-2 hover:bg-primary/10 transition">
        <Plus className="w-4 h-4" /> Ajouter une mesure
      </button>

      <AlertDialog open={removeOpen} onOpenChange={setRemoveOpen}>
        <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-3xl border-primary/30 shadow-gold">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-xl break-words">
              {toRemove?.label.trim() ? `Supprimer « ${toRemove.label.trim()} » ?` : "Supprimer cette ligne ?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              Cliquez ensuite sur Enregistrer pour appliquer la suppression sur le site.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel className="min-h-11 mt-0 rounded-full">Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => onChange(rows.filter((x) => x.id !== toRemove?.id))}
              className="min-h-11 rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
