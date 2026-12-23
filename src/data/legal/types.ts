export type LegalDoc = 'privacy' | 'terms' | 'rules' | 'deletion' | 'contact';
export const LEGAL_DOCS: LegalDoc[] = ['privacy', 'terms', 'rules', 'deletion', 'contact'];

export interface LegalSection {
  h: string;
  p: string[];
}

export interface LegalVars {
  /** provozovatel jednou větou */
  op: string;
  email: string;
  /** veřejný formulář pro nahlášení nezákonného obsahu */
  reportUrl: string;
}
