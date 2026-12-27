import { useId, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import FormHelperText from '@mui/material/FormHelperText';
import OutlinedInput, { type OutlinedInputProps } from '@mui/material/OutlinedInput';
import type { SxProps } from '@mui/material/styles';
import { colors } from '../app/theme';

type Props = Omit<OutlinedInputProps, 'error' | 'onChange' | 'value' | 'sx' | 'label'> & {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  help?: ReactNode;
  // Options of a drop-down list: [value, text]
  options?: readonly (readonly [string, string])[];
  sx?: SxProps;
  inputSx?: SxProps;
};

// Field of the mockups: label above, 44 px high
export default function Field({ label, value, onChange, error, help, options, sx, inputSx, inputProps, required, ...input }: Props) {
  const id = useId();
  const describedBy = error || help ? `${id}-help` : undefined;
  return (
    <Box sx={{ minWidth: 0, ...(sx as object) }}>
      <Box component="label" htmlFor={id} sx={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'text.secondary', pb: '6px' }}>{label}</Box>
      <OutlinedInput
        {...input}
        id={id}
        fullWidth
        value={value}
        required={required}
        onChange={(event) => onChange(event.target.value)}
        error={Boolean(error)}
        inputComponent={options ? ('select' as unknown as OutlinedInputProps['inputComponent']) : undefined}
        inputProps={{
          'aria-describedby': describedBy,
          ...inputProps,
          ...(options ? { style: { appearance: 'auto' }, children: options.map(([key, text]) => <option key={key} value={key}>{text}</option>) } : {}),
        }}
        sx={inputSx}
      />
      {(error || help) && <FormHelperText id={describedBy} sx={{ m: '4px 0 0', color: error ? colors.error : colors.muted }}>{error || help}</FormHelperText>}
    </Box>
  );
}
