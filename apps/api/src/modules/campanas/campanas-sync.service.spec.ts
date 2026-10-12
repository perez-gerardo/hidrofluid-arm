import { estadoDesdeMeta, objetivoDesdeMeta } from './campanas-sync.service';

describe('Traducción de campañas de Meta al sistema', () => {
  it.each([
    ['ACTIVE', 'ACTIVA'],
    ['PAUSED', 'PAUSADA'],
    ['CAMPAIGN_PAUSED', 'PAUSADA'],
    ['ARCHIVED', 'FINALIZADA'],
    ['DELETED', 'FINALIZADA'],
    // Estados intermedios (revisión, con problemas…): se muestran pausados para no aparentar que gastan
    ['IN_PROCESS', 'PAUSADA'],
    ['WITH_ISSUES', 'PAUSADA'],
    ['PENDING_REVIEW', 'PAUSADA'],
  ])('estado %s → %s', (meta, esperado) => {
    expect(estadoDesdeMeta(meta)).toBe(esperado);
  });

  it.each([
    ['OUTCOME_LEADS', 'LEADS'],
    ['OUTCOME_SALES', 'CONVERSIONES'],
    ['OUTCOME_AWARENESS', 'BRANDING'],
    ['OUTCOME_TRAFFIC', 'BRANDING'],
    ['OUTCOME_ENGAGEMENT', 'MENSAJES'],
    ['ALGO_NUEVO_DE_META', 'MENSAJES'],
    [undefined, 'MENSAJES'],
  ])('objetivo %s → %s', (meta, esperado) => {
    expect(objetivoDesdeMeta(meta)).toBe(esperado);
  });
});
