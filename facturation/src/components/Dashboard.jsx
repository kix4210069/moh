import { useState } from 'react';
import { motion } from 'framer-motion';
import { FilePlus2, FileText, PenLine, Send, CheckCircle2, Receipt, Car, Gauge as GaugeIcon, Wallet, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import StatsCard from './StatsCard';
import { Sparkline, MiniBars, Gauge, Segments, RevenueBars, CountUp, LineChart } from './Charts';
import { eur, totaux, derniersMois, pct } from '../utils';

const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

// Montant qui défile, avec les centimes estompés
function Big({ value }) {
  return (
    <CountUp
      value={value}
      format={(n) => {
        const [ent, dec] = eur(n).split(',');
        return `${ent},${dec}`;
      }}
    />
  );
}

const kEur = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace('.', ',')} k€` : `${Math.round(n)} €`);

const eurRond = (n) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);

export default function Dashboard({ factures, onNew, onList }) {
  const now = new Date();
  const mois = derniersMois(12);
  const parMois = (f) => mois.map((m) => factures.filter((x) => x.date.startsWith(m)).reduce((s, x) => s + f(x), 0));

  const ttc = (x) => totaux(x).ttc;
  const ca = parMois(ttc);
  const nb = parMois(() => 1);
  const pb = parMois((x) => x.lignes.filter((l) => l.label.startsWith('Pare-brise')).reduce((s, l) => s + Number(l.qte), 0));
  const total12 = ca.reduce((a, b) => a + b, 0);

  const enCours = factures.filter((f) => f.statut !== 'payee');
  const encours = enCours.reduce((s, f) => s + totaux(f).partAssurance, 0);
  const paye = factures.filter((f) => f.statut === 'payee').reduce((s, f) => s + ttc(f), 0);
  const totalAll = factures.reduce((s, f) => s + ttc(f), 0);
  const taux = totalAll ? paye / totalAll : 0;
  const panier = (i) => (nb[i] ? ca[i] / nb[i] : 0);
  const compte = (s) => factures.filter((f) => f.statut === s).length;

  // Histogramme hebdomadaire sur 48 semaines
  const semaines = Array.from({ length: 48 }, (_, i) => {
    const fin = new Date(now);
    fin.setDate(fin.getDate() - (47 - i) * 7);
    const debut = new Date(fin);
    debut.setDate(debut.getDate() - 6);
    const v = factures
      .filter((f) => {
        const d = new Date(f.date + 'T12:00');
        return d >= new Date(debut.toDateString()) && d <= new Date(fin.toDateString() + ' 23:59');
      });
    const total = v.reduce((s, f) => s + ttc(f), 0);
    const label = `Semaine du ${debut.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`;
    return { v: total, n: v.length, label, t: `${label} : ${eur(total)}` };
  });
  const parMoisData = mois.map((m, i) => {
    const [a, mm] = m.split('-');
    const label = `${MOIS[Number(mm) - 1]} ${a}`;
    return { v: ca[i], n: nb[i], label, t: `${label} : ${eur(ca[i])}` };
  });
  const [vue, setVue] = useState('semaine');
  const encaisse = parMois((x) => (x.statut === 'payee' ? ttc(x) : 0));
  const courbe = mois.map((m, i) => {
    const [a, mm] = m.split('-');
    return { v: ca[i], v2: encaisse[i], n: nb[i], court: MOIS[Number(mm) - 1], label: `${MOIS[Number(mm) - 1]} ${a}` };
  });
  const meilleur = courbe.reduce((b, d) => (d.v > b.v ? d : b), courbe[0]);
  const labels = mois.filter((_, i) => i % 2 === 1).map((m) => MOIS[Number(m.slice(5)) - 1]);

  const trimestre = Math.floor(now.getMonth() / 3) + 1;
  const dateTxt = now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const varCa = pct(ca[11], ca[10]);

  const fade = (i) => ({ initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { delay: i * 0.06 } });

  return (
    <div className="grid flex-1 gap-5 lg:grid-cols-12 lg:grid-rows-[auto_minmax(30rem,1fr)_auto]">
      {/* Accueil */}
      <motion.section {...fade(0)} className="lg:col-span-7">
        <p className="text-xs text-stone-500 first-letter:uppercase">
          {dateTxt} · Voici l'activité de votre atelier aujourd'hui
        </p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight text-stone-900 sm:text-5xl">Bon retour !</h1>
        <div className="mt-5 flex flex-wrap gap-2">
          <button onClick={onNew} className="btn btn-primary">
            <FilePlus2 size={16} /> Nouvelle facture
          </button>
          <button onClick={onList} className="btn btn-ghost">
            <FileText size={16} /> Voir les factures
          </button>
        </div>
        <div className="mt-5 inline-flex flex-wrap items-center gap-4 rounded-full border border-white bg-white/70 px-4 py-2 text-xs text-stone-700">
          <span className="flex items-center gap-1.5"><PenLine size={14} /> <b className="text-stone-900">{compte('brouillon')}</b> brouillons</span>
          <span className="flex items-center gap-1.5"><Send size={14} /> <b className="text-stone-900">{compte('envoyee')}</b> envoyées</span>
          <span className="flex items-center gap-1.5"><CheckCircle2 size={14} /> <b className="text-stone-900">{compte('payee')}</b> payées</span>
        </div>
      </motion.section>

      {/* Carte encours façon « Pipeline » */}
      <motion.section {...fade(1)} className="relative lg:col-span-5">
        <div className="absolute inset-x-6 -top-2 h-full rounded-2xl bg-white/10" />
        <div className="absolute inset-x-3 -top-1 h-full rounded-2xl bg-white/10" />
        <div className="glass-dark relative rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-white/70">
              <span className="h-1.5 w-1.5 rounded-full bg-(--accent-soft)" /> T{trimestre} · {now.getFullYear()}
            </span>
            <span className="font-semibold italic tracking-wide text-white/60">ENCOURS ASSURANCES</span>
          </div>
          <p className="mt-3 text-4xl font-semibold tracking-tight text-white">
            <Big value={encours} />
          </p>
          <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-xs text-white/80">
            {varCa >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />} CA du mois {varCa >= 0 ? '+' : ''}{varCa}% vs mois dernier
          </p>
          <p className="mt-3 text-xs text-white/50">
            {enCours.length} dossiers en attente de règlement · {eur(enCours.reduce((s, f) => s + totaux(f).franchise, 0))} de franchises clients
          </p>
        </div>
      </motion.section>

      {/* Chiffre d'affaires */}
      <motion.section {...fade(2)} className="glass-card flex flex-col rounded-2xl p-5 lg:col-span-7">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-sm font-medium text-stone-700">Chiffre d'affaires</p>
            <p className="text-xs text-stone-500">12 derniers mois · TTC</p>
          </div>
          <div className="relative flex rounded-full bg-stone-900/5 p-1 text-xs">
            {[['semaine', 'Par semaine'], ['mois', 'Par mois']].map(([k, l]) => (
              <button key={k} onClick={() => setVue(k)} className={`relative rounded-full px-3 py-1 ${vue === k ? 'text-stone-900' : 'text-stone-500 hover:text-stone-800'}`}>
                {vue === k && <motion.span layoutId="vue-ca" className="absolute inset-0 rounded-full bg-white shadow" transition={{ type: 'spring', stiffness: 400, damping: 30 }} />}
                <span className="relative">{l}</span>
              </button>
            ))}
          </div>
        </div>
        <p className="mt-3 flex flex-wrap items-baseline gap-3 text-3xl font-bold tracking-tight text-stone-900">
          <span><Big value={total12} /></span>
          <span className={`flex items-center text-xs font-medium ${varCa >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
            {varCa >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />} {Math.abs(varCa)}% ce mois-ci
          </span>
        </p>
        <div className="mt-4 flex flex-1 flex-col">
          <RevenueBars data={vue === 'semaine' ? semaines : parMoisData} labels={labels} vue={vue} format={eurRond} />
        </div>
      </motion.section>

      {/* 4 cartes StatsCard */}
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:col-span-5 lg:grid-rows-2">
        <motion.div {...fade(3)} className="h-full">
          <StatsCard title="Factures du mois" value={<CountUp value={nb[11]} />} change={pct(nb[11], nb[10])} note="vs mois dernier" icon={Receipt} gradient="from-(--accent) to-(--accent-deep)">
            <Sparkline data={nb} />
          </StatsCard>
        </motion.div>
        <motion.div {...fade(4)} className="h-full">
          <StatsCard title="Pare-brises posés" value={<CountUp value={pb[11]} />} change={pct(pb[11], pb[10])} note="vs mois dernier" icon={Car} gradient="from-(--accent-2) to-(--accent-deep)">
            <MiniBars data={pb.slice(-8)} />
          </StatsCard>
        </motion.div>
        <motion.div {...fade(5)} className="h-full">
          <StatsCard title="Taux d'encaissement" value={<CountUp value={taux * 100} format={(n) => `${n.toFixed(1).replace('.', ',')} %`} duree={1.6} />} icon={GaugeIcon} gradient="from-(--accent) to-(--accent-2)">
            <Gauge value={taux} />
            <p className="text-center text-[11px] text-stone-500">{eur(paye)} encaissés</p>
          </StatsCard>
        </motion.div>
        <motion.div {...fade(6)} className="h-full">
          <StatsCard title="Panier moyen" value={<CountUp value={panier(11)} format={eur} />} change={pct(panier(11), panier(10))} note="vs mois dernier" icon={Wallet} gradient="from-(--accent-2) to-(--accent)">
            <Segments value={Math.min(panier(11) / 1000, 1)} />
          </StatsCard>
        </motion.div>
      </div>

      {/* Courbe du chiffre d'affaires par mois */}
      <motion.section {...fade(7)} className="glass-card rounded-2xl p-5 lg:col-span-12">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-stone-700">Évolution du chiffre d'affaires</p>
            <p className="text-xs text-stone-500">Par mois · TTC · meilleur mois : {meilleur.label} ({eurRond(meilleur.v)})</p>
          </div>
          <div className="flex items-center gap-4 text-xs text-stone-600">
            <span className="flex items-center gap-1.5"><span className="h-1 w-5 rounded-full bg-(--accent)" /> Chiffre d'affaires</span>
            <span className="flex items-center gap-1.5"><span className="h-0 w-5 border-t-2 border-dashed border-(--accent-2)" /> Encaissé</span>
          </div>
        </div>
        <LineChart data={courbe} format={eurRond} formatCourt={kEur} />
      </motion.section>
    </div>
  );
}
