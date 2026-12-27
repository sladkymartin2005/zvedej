import { uid } from './id';

/**
 * Klíče řádků, které samy žádné id nemají (série cviku). Smazaný řádek si odnese svůj klíč,
 * takže zmizí opravdu ten správný a ostatní se jen dosunou.
 */
export class RowKeys {
  private lists = new Map<string, string[]>();

  /** klíče `count` řádků seznamu `list`; přidané řádky jsou na konci */
  of(list: string, count: number): readonly string[] {
    let keys = this.lists.get(list) ?? [];
    if (keys.length !== count) {
      keys = keys.slice(0, count);
      while (keys.length < count) keys.push(uid('row'));
      this.lists.set(list, keys);
    }
    return keys;
  }

  /** Volá se těsně před smazáním řádku. */
  remove(list: string, index: number) {
    const keys = this.lists.get(list);
    if (keys)
      this.lists.set(
        list,
        keys.filter((_, i) => i !== index),
      );
  }
}
