import * as catalog from "./catalog.js";
import type { Message } from "./format-message.js";

/** The English text of every component, as plain data to translate from. */
export const messages = { ...catalog };
/** Components with text of their own. */
export type LocalizedComponent = keyof typeof messages;
/** Replacement text for one component. Missing keys stay in English. */
export type MessageOverrides<C extends LocalizedComponent> = {
  [K in keyof (typeof messages)[C]]?: Message;
};
/** Replacement text by component, for LocaleProvider. */
export type Messages = { [C in LocalizedComponent]?: MessageOverrides<C> };

export {
  formatMessage,
  type Message,
  type MessageParams,
  type PluralMessage,
} from "./format-message.js";
export type { LocalizableError } from "./model-messages.js";
