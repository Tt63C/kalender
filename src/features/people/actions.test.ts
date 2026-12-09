import { mailUrl, splitLines, telUrl, whatsappUrl } from './actions';

describe('person actions', () => {
  it('builds tel links', () => {
    expect(telUrl('+49 (171) 123-45 67')).toBe('tel:+491711234567');
    expect(telUrl('0171 1234567')).toBe('tel:01711234567');
    expect(telUrl('ab')).toBeNull();
  });

  it('builds WhatsApp links with a country code', () => {
    expect(whatsappUrl('+49 171 1234567')).toBe('https://wa.me/491711234567');
    expect(whatsappUrl('0171 1234567')).toBe('https://wa.me/491711234567');
    expect(whatsappUrl('0043 660 1234567')).toBe('https://wa.me/436601234567');
    expect(whatsappUrl('112')).toBeNull();
  });

  it('builds mail links only for addresses', () => {
    expect(mailUrl(' max@example.de ')).toBe('mailto:max@example.de');
    expect(mailUrl('kein-mail')).toBeNull();
  });

  it('splits lines', () => {
    expect(splitLines(' a \n\nb\na')).toEqual(['a', 'b']);
  });
});
