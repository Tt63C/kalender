import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { createRepositories } from '@/data/repositories';
import { testContext } from '@/data/testing/context';
import { renderWithRepos } from '@/data/testing/renderWithRepos';

import { AttachmentsCard } from './AttachmentsCard';
import { addAttachment } from './files';
import { pickFile } from './pick';

jest.mock('expo-crypto', () => ({ randomUUID: () => '00000000-0000-4000-8000-000000000999' }));
// lucide ships ESM only; the card logic does not depend on the drawings.
jest.mock(
  '@/shared/ui/icons',
  () => new Proxy({}, { get: (_t, name) => (name === '__esModule' ? false : () => null) }),
);
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('./pick', () => ({ pickFile: jest.fn(), PermissionDeniedError: class extends Error {} }));
jest.mock('./files', () => ({ addAttachment: jest.fn(), FileTooLargeError: class extends Error {} }));

describe('AttachmentsCard', () => {
  it('lists the files of its owner and adds a picked file', async () => {
    const repos = createRepositories(testContext().ctx);
    const owner = { type: 'event' as const, ref: 'e1' };
    await repos.attachments.save(
      repos.attachments.draft(owner, { fileName: 'Dispo.pdf', mimeType: 'application/pdf', sizeBytes: 2048 }),
    );
    const picked = { uri: 'file:///tmp/a.jpg', name: 'a.jpg', mimeType: 'image/jpeg', size: 10 };
    jest.mocked(pickFile).mockResolvedValue(picked);
    jest.mocked(addAttachment).mockResolvedValue({ entries: [] });
    await renderWithRepos(repos, <AttachmentsCard owner={owner} />);
    expect(await screen.findByText('Dispo.pdf')).toBeTruthy();
    expect(screen.getByText('2 KB')).toBeTruthy();
    await fireEvent.press(screen.getByText('Datei anhängen'));
    await fireEvent.press(await screen.findByText('Datei'));
    await waitFor(() => expect(addAttachment).toHaveBeenCalledWith(repos, owner, picked));
    expect(pickFile).toHaveBeenCalledWith('file');
  });
});
