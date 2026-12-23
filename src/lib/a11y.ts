import { Platform } from 'react-native';

/**
 * Tlačítko, které jde zapnout a vypnout (čip, srdíčko). Web zná u tlačítek stav „stisknuto“, telefony „vybráno“.
 * Přepínačům, zaškrtávátkům a záložkám stačí aria-checked / aria-selected, ty platí všude.
 * Vlastnost accessibilityState webová verze knihovny ignoruje, proto se v aplikaci nepoužívá.
 */
export const pressed = (on: boolean): object => (Platform.OS === 'web' ? { 'aria-pressed': on } : { 'aria-selected': on });
