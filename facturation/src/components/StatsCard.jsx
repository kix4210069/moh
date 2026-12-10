import { motion } from 'framer-motion';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

// Reprise du composant de la vidéo, en verre dépoli clair comme sur la maquette.
// `children` accueille le mini-graphique de la carte.
const StatsCard = ({ title, value, change, icon: Icon, gradient, note, children }) => {
  const positive = change >= 0;
  return (
    <motion.div whileHover={{ y: -5 }} className="glass-card flex h-full flex-col rounded-2xl p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-stone-600">{title}</p>
        <div className={`rounded-full bg-gradient-to-br p-1.5 ${gradient}`}>
          <Icon size={14} className="text-white" />
        </div>
      </div>
      <div className="my-3 flex min-h-20 flex-1 flex-col">{children}</div>
      <h2 className="text-xl font-bold tracking-tight text-stone-900 sm:text-2xl">{value}</h2>
      {change !== undefined && (
        <p className={`flex items-center gap-1 text-xs ${positive ? 'text-emerald-700' : 'text-rose-600'}`}>
          {positive ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />} {Math.abs(change)}%
          <span className="text-stone-500">{note}</span>
        </p>
      )}
    </motion.div>
  );
};

export default StatsCard;
