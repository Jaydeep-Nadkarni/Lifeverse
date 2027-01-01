import { PILLARS } from '../lib/options.js';
import { Select } from './Select.jsx';

const AREAS = PILLARS.map(({ id, name }) => ({ value: id, label: name }));
const WITH_NONE = [{ value: '', label: 'None' }, ...AREAS];

export const PillarSelect = ({ value, onChange, optional = false }) => (
  <Select label="Area" options={optional ? WITH_NONE : AREAS} value={value} onChange={onChange} />
);
