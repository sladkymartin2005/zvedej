import { exerciseName, maxName } from '../data/exercises';
import { formatDate } from './date';
import { translate, type Lang, LOCALES } from './i18n';
import { logSetCount, logTonnage } from './training';
import type { TrainingData } from './types';
import { formatNumber, formatWeight, type Unit } from './units';

const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Sestaví tištěnou podobu tréninků (HTML → PDF). */
export function trainingDoc(data: TrainingData, lang: Lang, unit: Unit, owner: string) {
  const t = (k: Parameters<typeof translate>[1]) => translate(lang, k);
  const locale = LOCALES[lang];
  const logs = [...data.logs].sort((a, b) => b.date.localeCompare(a.date));
  const maxes = Object.entries(data.maxes);

  const maxRows = maxes
    .map(
      ([id, kg]) =>
        `<tr><td>${esc(maxName(id, lang, data.customExercises))}</td><td class="r">${esc(formatWeight(kg, unit))}</td></tr>`,
    )
    .join('');

  const logHtml = logs
    .map((l) => {
      const exs = l.exercises
        .map((e) => {
          const sets = e.sets
            .map((s) => {
              const text = esc(`${s.reps}×${formatNumber(unit === 'kg' ? s.kg : s.kg / 0.45359237, 0)}`);
              // neúspěšný pokus je přeškrtnutý jako v zápisu ze závodů
              return s.failed ? `<s>${text}</s>` : text;
            })
            .join(', ');
          return `<tr><td>${esc(exerciseName(e.exerciseId, lang, data.customExercises, e.customName))}</td><td>${sets} ${esc(unit)}</td></tr>`;
        })
        .join('');
      return `<section><h3>${esc(l.title)} <span>${esc(formatDate(l.date, locale))}</span></h3>
        <p class="meta">${esc(t('tr.log.sets'))}: ${esc(logSetCount(l))}, ${esc(t('tr.tonnage'))}: ${esc(formatWeight(logTonnage(l), unit))}${l.rpe ? `, RPE ${esc(l.rpe)}` : ''}${l.durationMin ? `, ${esc(l.durationMin)} min` : ''}</p>
        <table>${exs}</table>${l.notes ? `<p class="note">${esc(l.notes)}</p>` : ''}</section>`;
    })
    .join('');

  const css = `
    .zv{font-family:-apple-system,Helvetica,Arial,sans-serif;color:#0F2D5B;padding:28px;font-size:13px}
    h1{color:#0F2D5B;margin:0 0 2px;font-size:26px} .sub{color:#5B6B84;margin:0 0 18px}
    .bar{height:5px;background:linear-gradient(90deg,#0F2D5B 33%,#fff 33% 66%,#A50F15 66%);border:1px solid #DCE3EC;margin-bottom:18px}
    h2{font-size:15px;border-bottom:2px solid #A50F15;padding-bottom:3px;margin:22px 0 8px}
    h3{font-size:14px;margin:14px 0 2px;display:flex;justify-content:space-between} h3 span{color:#5B6B84;font-weight:400}
    .meta{color:#5B6B84;margin:0 0 4px;font-size:12px} table{width:100%;border-collapse:collapse}
    td{padding:3px 0;border-bottom:1px solid #EEF3F9} td.r{text-align:right;font-weight:700} .note{font-style:italic;margin:4px 0}
    section{break-inside:avoid}`;
  const body = `<h1>Zvedej – ${esc(t('tab.training'))}</h1>
  <p class="sub">${esc(owner)}, ${esc(formatDate(new Date().toISOString(), locale))}</p><div class="bar"></div>
  ${maxRows ? `<h2>${esc(t('tr.maxes'))}</h2><table>${maxRows}</table>` : ''}
  <h2>${esc(t('tr.log'))} (${logs.length})</h2>${logHtml || `<p>${esc(t('tr.noLogs'))}</p>`}`;
  return { css, body };
}

export function trainingHtml(data: TrainingData, lang: Lang, unit: Unit, owner: string) {
  const { css, body } = trainingDoc(data, lang, unit, owner);
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body class="zv">${body}</body></html>`;
}

export const pdfFileName = () => `zvedej-treninky-${new Date().toISOString().slice(0, 10)}.pdf`;
