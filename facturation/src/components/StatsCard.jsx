import { motion } from 'framer-motion';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

const StatsCard = ({ title, value, change, icon: Icon, gradient }) => {
  const positive = change >= 0;
  return (
    <motion.div whileHover={{ y: -5 }} className="glass-card p-6 rounded-2xl">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-white/60">{title}</p>
          <h2 className="text-2xl font-bold text-white">{value}</h2>
          {change !== undefined && (
            <p
              className={`flex items-center gap-1 text-sm ${
                positive ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {positive ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}{' '}
              {Math.abs(change)}%
            </p>
          )}
        </div>
        <div className={`rounded-xl bg-gradient-to-br p-3 ${gradient}`}>
          <Icon size={24} className="text-white" />
        </div>
      </div>
    </motion.div>
  );
};

export default StatsCard;
