import { ACTIONS, STATUSES } from 'pvp-log';
import { lang } from '../lang';

const API = 'https://v2.xivapi.com/api';

export const iconUrl = (icon: number) => {
  const pad = (n: number) => String(n).padStart(6, '0');
  const path = `ui/icon/${pad(icon - (icon % 1000))}/${pad(icon)}_hr1.tex`;
  return `${API}/asset?path=${path}&format=png`;
};

export const getAction = (id: number) => {
  const action = ACTIONS[id];
  return action && { name: action[lang], icon: action.icon };
};

export const getStatus = (id: number) => {
  const status = STATUSES[id];
  return status && { name: status[lang], icon: status.icon, kind: status.kind };
};
