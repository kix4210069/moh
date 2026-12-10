import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Printer, PenLine, ShieldCheck, AlertTriangle, RotateCcw, Check } from 'lucide-react';
import SignaturePad from './SignaturePad';
import { eur, totaux } from '../utils';

const dateFr = (iso) => (iso ? new Date(iso.length === 10 ? iso + 'T12:00' : iso).toLocaleDateString('fr-FR') : '—');
const heureFr = (iso) => new Date(iso).toLocaleTimeString('fr-FR');

// Ce qui fait foi : si une de ces valeurs change après signature, l'empreinte ne correspond plus.
function contenu(f, E) {
  const t = totaux(f);
  return JSON.stringify({
    cedant: [f.client.nom, f.client.adresse, f.client.tel, f.client.email],
    cessionnaire: [E.nom, E.adresse, E.siret, E.tel, E.email],
    debiteur: [f.assurance.compagnie, f.assurance.adresse, f.assurance.email, f.assurance.police, f.assurance.sinistre],
    creance: [f.sinistre?.date, f.sinistre?.lieu, f.sinistre?.vitrage, f.vehicule.marque, f.vehicule.modele, f.vehicule.immat, f.vehicule.vin],
    montant: t.partAssurance.toFixed(2),
    franchise: t.franchise.toFixed(2),
    dossier: f.id,
  });
}

async function sha256(texte) {
  if (!globalThis.crypto?.subtle) return '';
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texte));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export default function CessionCreance({ facture: f, entreprise: E, logo, onBack, onSigner }) {
  const [sigCedant, setSigCedant] = useState(null);
  const [sigCess, setSigCess] = useState(null);
  const [lu, setLu] = useState(false);
  const [msg, setMsg] = useState('');
  const [empreinteActuelle, setEmpreinteActuelle] = useState(null);
  const c = f.cession;
  const t = totaux(f);
  const texte = useMemo(() => contenu(f, E), [f, E]);

  useEffect(() => {
    let vivant = true;
    sha256(texte).then((h) => vivant && setEmpreinteActuelle(h));
    return () => { vivant = false; };
  }, [texte]);

  const modifieApres = c && empreinteActuelle && c.empreinte && empreinteActuelle !== c.empreinte;

  const manquants = [
    [f.client.nom, 'nom du client'],
    [f.client.adresse, 'adresse du client'],
    [f.vehicule.immat, 'immatriculation'],
    [f.assurance.compagnie, "compagnie d'assurance"],
    [f.sinistre?.date, 'date du sinistre'],
    [E.nom, "nom de l'atelier (Paramètres)"],
    [E.adresse, "adresse de l'atelier (Paramètres)"],
  ].filter(([v]) => !v).map(([, l]) => l);

  const signer = async () => {
    const date = new Date().toISOString();
    onSigner({
      date,
      empreinte: await sha256(texte),
      signatureCedant: sigCedant,
      signatureCessionnaire: sigCess,
      navigateur: navigator.userAgent.match(/(Firefox|Edg|Chrome|Safari)\//)?.[1]?.replace('Edg', 'Edge') || 'Navigateur',
    });
  };

  const imprimer = () => {
    if (window.self !== window.top) {
      setMsg("L'impression n'est pas disponible dans cet aperçu en ligne : lance l'app sur ton ordinateur pour imprimer ou créer un PDF.");
      return;
    }
    try { window.print(); } catch { setMsg('Impression indisponible ici.'); }
  };

  const fait = `Fait à ${E.ville || E.nom}, le ${c ? dateFr(c.date) : dateFr(new Date().toISOString())}`;
  const p = { f, E, logo, t, c, fait };

  return (
    <div>
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <button onClick={onBack} className="btn btn-ghost"><ArrowLeft size={16} /> Retour</button>
        <div className="flex items-center gap-3">
          {c && <span className="flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-sm font-medium text-emerald-800"><Check size={14} /> Signée le {dateFr(c.date)} à {heureFr(c.date)}</span>}
          <button onClick={imprimer} className="btn btn-primary"><Printer size={16} /> Imprimer / PDF</button>
        </div>
      </div>
      {msg && <p className="no-print mx-auto mb-4 max-w-3xl rounded-lg bg-amber-100 p-3 text-sm text-amber-800">{msg}</p>}

      {modifieApres && (
        <div className="no-print mx-auto mb-4 flex max-w-3xl flex-wrap items-center gap-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
          <AlertTriangle size={16} /> Le dossier a été modifié après la signature : l'acte ne correspond plus à ce qui a été signé.
          <button onClick={() => onSigner(null)} className="btn btn-ghost py-1"><RotateCcw size={14} /> Faire signer à nouveau</button>
        </div>
      )}

      {/* Signature à l'écran, tant que l'acte n'est pas signé */}
      {!c && (
        <section className="no-print glass-soft mx-auto mb-6 max-w-3xl space-y-4 rounded-2xl p-5">
          <h3 className="flex items-center gap-2 font-semibold text-(--accent-text)"><PenLine size={18} /> Faire signer la cession de créance</h3>
          {manquants.length > 0 && (
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
              À compléter avant signature : {manquants.join(', ')}.
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="label">Le cédant · {f.client.nom || 'client'}</p>
              <SignaturePad onChange={setSigCedant} label="Signature du client" />
            </div>
            <div>
              <p className="label">Le cessionnaire · {E.nom}</p>
              <SignaturePad onChange={setSigCess} label="Signature de l'atelier" />
            </div>
          </div>
          <label className="flex items-start gap-2 text-sm text-stone-700">
            <input type="checkbox" checked={lu} onChange={(e) => setLu(e.target.checked)} className="mt-1 accent-(--accent)" />
            Le client a lu et approuvé l'acte de cession de créance, la notification et la convention ci-dessous.
          </label>
          <button
            onClick={signer}
            disabled={!sigCedant || !sigCess || !lu || manquants.length > 0}
            className="btn btn-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ShieldCheck size={16} /> Valider les signatures
          </button>
        </section>
      )}

      <div className="space-y-8">
        <Page {...p} titre="Acte de cession de créance" sur="Acte juridique" base="Articles 1321 à 1326 du Code civil">
          <p className="mb-3 text-sm">Entre les soussignés, il a été convenu et arrêté ce qui suit :</p>
          <div className="grid grid-cols-3 gap-3 text-xs">
            <Partie titre="Cédant" lignes={[[null, f.client.nom, true], ['Adresse', f.client.adresse], ['Téléphone', f.client.tel], ['Email', f.client.email]]} />
            <Partie titre="Cessionnaire" accent lignes={[[null, E.nom, true], ['Adresse', E.adresse], ['Téléphone', E.tel], ['Email', E.email], ['SIRET', E.siret]]} />
            <Partie titre="Débiteur cédé" lignes={[[null, f.assurance.compagnie, true], ['Adresse', f.assurance.adresse], ['Email', f.assurance.email], ['N° assuré / contrat', f.assurance.police], ['N° sinistre', f.assurance.sinistre]]} />
          </div>
          <Cadre titre="Créance cédée">
            <Table lignes={[
              ['Objet', "Indemnité d'assurance au titre de la garantie bris de glace"],
              ['Date du sinistre', dateFr(f.sinistre?.date)],
              ['Lieu du sinistre', f.sinistre?.lieu],
              ['Vitrage endommagé', f.sinistre?.vitrage],
              ['Véhicule', `${f.vehicule.marque} ${f.vehicule.modele}`.trim()],
              ['Immatriculation', f.vehicule.immat],
              ['VIN', f.vehicule.vin],
              ['Montant de la créance', `${eur(t.partAssurance)} TTC, sous réserve d'expertise (franchise de ${eur(t.franchise)} à la charge du cédant)`],
            ]} />
          </Cadre>
          <div className="mt-4 space-y-2 text-xs leading-relaxed text-slate-700">
            <p>Le cédant déclare expressément transférer au cessionnaire, qui accepte, la créance ci-dessus désignée qu'il détient sur le débiteur cédé au titre de l'indemnisation du sinistre visé.</p>
            <p>Conformément aux articles 1321 et suivants du Code civil, cette cession est notifiée au débiteur cédé afin de lui être opposable (article 1324).</p>
            <p>Le cessionnaire acquiert ainsi tous les droits et actions du cédant à l'encontre du débiteur cédé dans la limite du montant ci-dessus, hors franchise contractuelle éventuelle restant à la charge du cédant.</p>
          </div>
          <Signatures {...p} gauche={['Le cessionnaire', E.nom, 'cess']} droite={['Le cédant', f.client.nom, 'ced']} />
        </Page>

        <Page {...p} titre="Notification de cession de créance" sur="Acte juridique" base="Article 1324 du Code civil">
          <div className="flex justify-between text-xs">
            <div>
              <p className="font-semibold tracking-widest text-(--accent-text) uppercase">Expéditeur (cessionnaire)</p>
              <p className="font-semibold">{E.nom}</p><p>{E.adresse}</p><p>{E.tel}</p><p>{E.email}</p>
            </div>
            <div className="text-right">
              <p className="font-semibold tracking-widest text-(--accent-text) uppercase">Destinataire (débiteur)</p>
              <p className="font-semibold">{f.assurance.compagnie}</p><p>{f.assurance.adresse}</p><p>{f.assurance.email}</p>
            </div>
          </div>
          <p className="mt-4 rounded-full border border-slate-200 px-4 py-2 text-xs"><b className="tracking-widest text-slate-400 uppercase">Objet :</b> Notification de cession de créance — Sinistre du {dateFr(f.sinistre?.date)}</p>
          <div className="mt-4 space-y-2 text-xs leading-relaxed text-slate-700">
            <p>Madame, Monsieur,</p>
            <p>Conformément aux dispositions de l'article 1324 du Code civil, nous vous notifions par la présente la cession de créance intervenue entre :</p>
            <ul className="list-disc pl-5">
              <li><b>Le cédant</b> : {f.client.nom}, assuré(e) auprès de votre compagnie pour le véhicule immatriculé <b>{f.vehicule.immat}</b> ;</li>
              <li><b>Le cessionnaire</b> : {E.nom}.</li>
            </ul>
            <p>Cette cession porte sur l'indemnité d'assurance due au titre de la garantie bris de glace pour le sinistre survenu le <b>{dateFr(f.sinistre?.date)}</b>{f.assurance.police && <>, sous le numéro d'assuré <b>{f.assurance.police}</b></>}{f.assurance.sinistre && <> et le numéro de sinistre <b>{f.assurance.sinistre}</b></>}.</p>
            <p>À compter de la présente notification, le cessionnaire est seul habilité à recevoir le paiement de l'indemnité, dans la limite du montant qui sera arrêté par vos services après expertise éventuelle, hors franchise restant à la charge du cédant.</p>
            <p>Le règlement devra être adressé directement au cessionnaire selon les coordonnées figurant en en-tête de la présente.</p>
            <p>Nous restons à votre disposition pour tout document complémentaire nécessaire au traitement de ce dossier.</p>
            <p>Veuillez agréer, Madame, Monsieur, l'expression de nos salutations distinguées.</p>
          </div>
          <Signatures {...p} gauche={['Signature & cachet du cessionnaire', E.nom, 'cess']} />
        </Page>

        <Page {...p} titre="Convention" sur="Cadre légal" base="Code civil et Code des assurances">
          <div className="space-y-3 text-xs leading-relaxed text-slate-700">
            <p>La présente convention a pour objet d'organiser les modalités de prise en charge et de règlement direct des réparations réalisées par le cessionnaire au bénéfice du cédant, dans le cadre de la garantie bris de glace.</p>
            {ARTICLES.map(([titre, corps], i) => (
              <div key={titre}>
                <p className="font-bold tracking-widest text-slate-800 uppercase">Article {i + 1} — {titre}</p>
                <p>{corps}</p>
              </div>
            ))}
          </div>
          <Signatures {...p} gauche={['Le cédant', f.client.nom, 'ced']} droite={['Le cessionnaire', E.nom, 'cess']} />
        </Page>
      </div>
    </div>
  );
}

const ARTICLES = [
  ['Objet', "Le cédant transfère au cessionnaire sa créance d'indemnité d'assurance sur le débiteur cédé pour les réparations effectuées à la suite du sinistre visé dans l'acte de cession de créance annexé à la présente."],
  ['Droits transmis', "Le cessionnaire acquiert, dans les limites du montant cédé, la créance du cédant à l'encontre de la compagnie d'assurance débitrice, avec tous les droits, actions et accessoires qui y sont attachés, conformément à l'article 1321 du Code civil."],
  ['Règlement direct', "La compagnie d'assurance règle directement le montant de l'indemnisation au cessionnaire sur présentation des justificatifs (acte de cession, déclaration de sinistre, facture des réparations) et après expertise éventuelle, la cession lui étant opposable dès sa notification (article 1324 du Code civil)."],
  ['Franchise', "La franchise contractuelle prévue au contrat d'assurance du cédant reste à sa charge et est due directement au cessionnaire le jour de l'intervention, sauf accord particulier écrit entre les parties."],
  ['Engagement du cessionnaire', "Le cessionnaire s'engage à réaliser les réparations dans les règles de l'art, avec des pièces et fournitures conformes aux spécifications du constructeur, et à fournir au cédant et à son assureur l'ensemble des justificatifs de l'intervention."],
  ['Garantie', "Les réparations sont garanties dans les conditions prévues par le bon de garantie remis au cédant à l'issue de l'intervention. La garantie ne couvre pas les dégradations ultérieures non imputables au cessionnaire."],
  ['Litige', "En cas de différend, les parties s'efforceront de trouver une solution amiable avant tout recours juridictionnel. À défaut, le litige sera porté devant les juridictions compétentes du ressort du siège social du cessionnaire."],
];

function Page({ E, logo, titre, sur, base, children }) {
  return (
    <article className="page-acte mx-auto flex max-w-3xl flex-col rounded-2xl border border-stone-200 bg-white p-10 text-slate-800 shadow-xl print:rounded-none print:border-0 print:shadow-none">
      <header className="border-b border-slate-200 pb-4">
        {logo && <img src={logo} alt="" className="mb-3 h-14 w-14 object-contain" />}
        <p className="text-sm font-bold tracking-widest uppercase">{E.nom}</p>
        <p className="text-xs text-slate-500">{E.adresse}</p>
        <p className="text-xs text-slate-400">{[E.tel, E.email].filter(Boolean).join(' · ')}{E.siret && ` · SIRET ${E.siret}`}</p>
      </header>
      <div className="border-b border-slate-200 py-4">
        <p className="text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase">{sur}</p>
        <h2 className="text-2xl font-bold" style={{ color: 'var(--accent-text)' }}>{titre}</h2>
        <p className="text-xs text-slate-400">{base}</p>
      </div>
      <div className="flex-1 pt-4">{children}</div>
      <footer className="mt-6 border-t border-slate-200 pt-3 text-[10px] text-slate-400">
        <b className="text-slate-500">{E.nom}</b>{E.siret && ` · SIRET ${E.siret}`}{E.tva && ` · TVA ${E.tva}`} · {E.adresse}
      </footer>
    </article>
  );
}

const Partie = ({ titre, lignes, accent }) => (
  <div className={`rounded-xl border p-3 ${accent ? 'border-(--accent)/40 bg-(--accent)/5' : 'border-slate-200'}`}>
    <p className={`mb-1 text-[10px] font-bold tracking-widest uppercase ${accent ? 'text-(--accent-text)' : 'text-slate-400'}`}>{titre}</p>
    {lignes.filter(([, v]) => v).map(([k, v, gras]) => (
      <div key={k || 'n'} className="mb-1">
        {k && <p className="text-[9px] tracking-widest text-slate-400 uppercase">{k}</p>}
        <p className={gras ? 'text-sm font-semibold' : ''}>{v}</p>
      </div>
    ))}
  </div>
);

const Cadre = ({ titre, children }) => (
  <div className="mt-4 rounded-xl border border-slate-200 p-3">
    <p className="mb-2 text-[10px] font-bold tracking-widest text-slate-400 uppercase">{titre}</p>
    {children}
  </div>
);

const Table = ({ lignes }) => (
  <table className="w-full text-xs">
    <tbody>
      {lignes.filter(([, v]) => v).map(([k, v]) => (
        <tr key={k}><td className="w-40 py-0.5 align-top text-slate-500">{k}</td><td className="py-0.5">{v}</td></tr>
      ))}
    </tbody>
  </table>
);

function Signatures({ c, fait, gauche, droite }) {
  const bloc = ([titre, nom, qui]) => {
    const img = c && (qui === 'ced' ? c.signatureCedant : c.signatureCessionnaire);
    return (
      <div className="rounded-xl border border-slate-200 p-3 text-xs">
        <p className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">{titre}</p>
        <p className="font-semibold">{nom}</p>
        <p className="text-slate-500">{fait}</p>
        <div className="mt-2 grid h-20 place-items-center rounded-lg border border-slate-100">
          {img ? <img src={img} alt={`Signature ${nom}`} className="max-h-18 object-contain" /> : <span className="text-slate-300">Signature</span>}
        </div>
        {c && qui === 'ced' && (
          <div className="mt-2 rounded-lg bg-slate-50 p-2 text-[10px] text-slate-500">
            <p className="font-semibold text-slate-700">Signature électronique simple · Lu et approuvé</p>
            <p>Horodatage : {dateFr(c.date)} à {heureFr(c.date)} · {c.navigateur}</p>
            {c.empreinte && <p className="font-mono break-all">SHA-256 : {c.empreinte}</p>}
            <p>Article 1367 du Code civil</p>
          </div>
        )}
      </div>
    );
  };
  return (
    <div className={`mt-6 grid gap-3 ${droite ? 'grid-cols-2' : 'grid-cols-1 sm:w-1/2'}`}>
      {bloc(gauche)}
      {droite && bloc(droite)}
    </div>
  );
}
