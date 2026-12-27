import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Icon, { type IconName } from './Icon';

const TONES = {
  success: { bgcolor: '#E3F3E8', color: '#1E6B3C' },
  warning: { bgcolor: '#FFF1DC', color: '#7A4800' },
  error: { bgcolor: '#FCE8E6', color: '#A32018' },
  info: { bgcolor: '#E4ECF6', color: '#274B78' },
  neutral: { bgcolor: '#ECECE6', color: '#4E4E45' },
};
export type Tone = keyof typeof TONES;

export default function Tag({ tone = 'neutral', icon, children }: { tone?: Tone; icon?: IconName; children: ReactNode }) {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: '5px', borderRadius: '6px', p: '3px 8px', fontSize: 12, fontWeight: 600, lineHeight: '16px', whiteSpace: 'nowrap', ...TONES[tone] }}>
      {icon && <Icon name={icon} size={13} />}
      {children}
    </Box>
  );
}
