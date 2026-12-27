import { describe, expect, test } from '@jest/globals';
import { errorReport } from '../src/lib/errorReport';

describe('Hlášení chyby', () => {
  test('pošle jen technický popis, obrazovku a verzi', () => {
    const e = new TypeError('x is undefined');
    e.stack = 'TypeError: x is undefined\n    at Log (entry.js:1:2)';
    expect(errorReport(e, '/zvedej/log/wl1?a=1', 'web', '1.0.0')).toEqual({
      message: 'TypeError: x is undefined',
      stack: 'TypeError: x is undefined\n    at Log (entry.js:1:2)',
      screen: '/log/…',
      app: 'web 1.0.0',
    });
  });
  test('vynechá osobní a přihlašovací údaje i ze zásobníku', () => {
    const e = new Error('test@example.net https://media.test/a?X-Amz-Signature=private');
    e.stack = 'Bearer private\n{"password":"private key"}\nrefresh_token=private\neyJxxx.yyy.zzz';
    const report = errorReport(e, '/zvedej/chat/private#access_token=private', 'ios', '1');
    expect(report.screen).toBe('/chat/…');
    expect(JSON.stringify(report)).not.toMatch(/private|example|media\.test|eyJ/);
  });
  test('zvládne i chybu, která není Error', () => {
    expect(errorReport('něco', '', 'ios', '1.0.0')).toEqual({ message: 'něco', stack: '', screen: '', app: 'ios 1.0.0' });
    expect(errorReport(undefined, '', 'ios', '1.0.0').message).toBe('Neznámá chyba');
  });
  test('dlouhý text zkrátí na to, co databáze přijme', () => {
    const e = new Error('a'.repeat(500));
    e.stack = 'b'.repeat(5000);
    const r = errorReport(e, '', 'web', '1.0.0');
    expect(r.message).toHaveLength(300);
    expect(r.stack).toHaveLength(2000);
  });
});
