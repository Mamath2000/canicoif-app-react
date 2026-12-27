import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import type { SxProps } from '@mui/material/styles';
import { colors } from '../app/theme';

type Props<T extends string> = {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
  disabled?: boolean;
  sx?: SxProps;
};

// Choice between a few options, all visible
export default function Segmented<T extends string>({ label, value, options, onChange, disabled, sx }: Props<T>) {
  return (
    <Box role="group" aria-label={label} sx={{ display: 'flex', gap: '2px', bgcolor: colors.segment, borderRadius: '8px', p: '2px', ...(sx as object) }}>
      {options.map(([key, text]) => {
        const selected = key === value;
        return (
          <ButtonBase
            key={key}
            aria-pressed={selected}
            disabled={disabled}
            onClick={() => onChange(key)}
            sx={{
              flex: '1 1 auto', height: { xs: 44, md: 40 }, px: '12px', borderRadius: '6px', whiteSpace: 'nowrap', fontWeight: 600, fontSize: 13,
              bgcolor: selected ? '#fff' : 'transparent', color: selected ? colors.text : colors.muted,
              boxShadow: selected ? '0 1px 3px rgba(31,31,24,.18)' : 'none',
            }}
          >
            {text}
          </ButtonBase>
        );
      })}
    </Box>
  );
}
