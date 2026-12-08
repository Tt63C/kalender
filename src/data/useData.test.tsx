import { act, renderHook, waitFor } from '@testing-library/react-native';

import { emitDataChange } from './changes';
import { useData } from './useData';

describe('useData (native)', () => {
  it('loads and reloads when a watched table changes', async () => {
    let calls = 0;
    const load = jest.fn(async () => {
      calls += 1;
      return calls;
    });
    const { result } = await renderHook(() => useData(['events'], ['x'], load));
    await waitFor(() => expect(result.current.data).toBe(1));
    expect(result.current.loading).toBe(false);

    await act(async () => emitDataChange(['areas'], 'local'));
    expect(load).toHaveBeenCalledTimes(1);

    await act(async () => emitDataChange(['events'], 'sync'));
    await waitFor(() => expect(result.current.data).toBe(2));
  });

  it('keeps the last data and reports errors', async () => {
    let fail = false;
    const { result } = await renderHook(() =>
      useData(['events'], [], async () => {
        if (fail) throw new Error('kaputt');
        return 'ok';
      }),
    );
    await waitFor(() => expect(result.current.data).toBe('ok'));
    fail = true;
    await act(async () => emitDataChange(['events'], 'local'));
    await waitFor(() => expect(result.current.error?.message).toBe('kaputt'));
    expect(result.current.data).toBe('ok');
  });
});
