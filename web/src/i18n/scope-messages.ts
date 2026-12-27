import type { AbstractIntlMessages } from 'next-intl';

const SHARED_TOP_KEYS = [
  'common',
  'nav',
  'theme',
  'motion',
  'displaySettings',
  'footer',
  'errors',
  'demo',
  'forbidden',
  'portals',
  'catalog',
] as const;

export function pickClientMessages(
  messages: AbstractIntlMessages,
  extraKeys: ReadonlyArray<string> = [],
): AbstractIntlMessages {
  const out: AbstractIntlMessages = {};
  for (const key of SHARED_TOP_KEYS) {
    if (messages[key] !== undefined) {
      out[key] = messages[key];
    }
  }

  const rawDesignKit = messages.designKit as AbstractIntlMessages | undefined;
  if (rawDesignKit && !extraKeys.includes('designKit')) {
    const { gallery: _omit, ...sharedKit } = rawDesignKit;
    void _omit;
    out.designKit = sharedKit;
  }

  const rawNotif = messages.notifications as AbstractIntlMessages | undefined;
  if (rawNotif && !extraKeys.includes('notifications')) {
    out.notifications = {
      ...(rawNotif.bellLabel !== undefined ? { bellLabel: rawNotif.bellLabel } : {}),
      ...(rawNotif.bellOverflow !== undefined
        ? { bellOverflow: rawNotif.bellOverflow }
        : {}),
    };
  }

  for (const extra of extraKeys) {
    if (messages[extra] !== undefined) {
      out[extra] = messages[extra];
    }
  }

  return out;
}
