export interface HelpItem {
  q: string;
  a: string;
  /** jen v aplikaci z obchodu (ne ve webové verzi) */
  nativeOnly?: boolean;
}
export interface HelpSection {
  id: string;
  icon: string;
  title: string;
  items: HelpItem[];
}
