import { describe, expect, it } from '@jest/globals';
import { confirmMessage, mergeMessages, PENDING, showsTime, type ChatMessage } from '../src/lib/chatMessages';

const msg = (id: string, sec: number, senderId = 'a', body = id): ChatMessage => ({
  id,
  senderId,
  recipientId: senderId === 'a' ? 'b' : 'a',
  body,
  createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, sec)).toISOString(),
  readAt: null,
});
const ids = (l: ChatMessage[]) => l.map((m) => m.id);

describe('zprávy v chatu', () => {
  it('starší odpověď serveru nesmaže právě potvrzenou zprávu', () => {
    const prev = [msg('1', 1), msg('2', 2)];
    expect(ids(mergeMessages(prev, [msg('1', 1)]))).toEqual(['1', '2']);
  });
  it('čekající zpráva zůstane poslední, i když druhý mezitím napíše', () => {
    const temp = msg(`${PENDING}1`, 5, 'a', 'ahoj');
    expect(ids(mergeMessages([msg('1', 1), temp], [msg('1', 1), msg('2', 9, 'b')]))).toEqual(['1', '2', temp.id]);
  });
  it('zpráva doručená před potvrzením se nezdvojí a nechá si svůj řádek (i s posunutými hodinami)', () => {
    const temp = msg(`${PENDING}1`, 50, 'a', 'ahoj');
    const merged = mergeMessages([temp], [msg('7', 3, 'a', 'ahoj')]);
    expect(ids(merged)).toEqual(['7']);
    expect(merged[0].localKey).toBe(temp.id);
    expect(ids(confirmMessage(merged, temp.id, msg('7', 3, 'a', 'ahoj')))).toEqual(['7']);
  });
  it('potvrzení seřadí zprávy podle času serveru', () => {
    const temp = msg(`${PENDING}1`, 1);
    const out = confirmMessage([msg('2', 4, 'b'), temp], temp.id, msg('3', 3));
    expect(ids(out)).toEqual(['3', '2']);
    expect(out[0].localKey).toBe(temp.id);
  });
  it('stejný text jako starší zpráva čekající zprávu neschová', () => {
    const old = msg('1', 1, 'a', 'ok');
    const temp = msg(`${PENDING}1`, 2, 'a', 'ok');
    expect(ids(mergeMessages([old, temp], [old]))).toEqual(['1', temp.id]);
  });
  it('beze změny vrátí stejné pole', () => {
    const prev = [msg('1', 1)];
    expect(mergeMessages(prev, [msg('1', 1)])).toBe(prev);
  });
  it('čas je jen pod poslední zprávou z téže minuty', () => {
    const list = [msg('1', 5), msg('2', 40, 'b'), msg('3', 59), msg('4', 60)];
    expect(list.filter((m, i) => showsTime(m, list[i + 1])).map((m) => m.id)).toEqual(['3', '4']);
    // stejný čas, ale jiný den
    expect(showsTime(msg('1', 5), msg('2', 86_405))).toBe(true);
  });
});
