import { describe, expect, it } from 'vitest';

import { displayNames, registeredName } from '../src/client-names.js';

/** Midday UTC, so the local calendar date is the same in any US timezone. */
const oct6 = Date.UTC(2026, 9, 6, 18);
const nov5 = Date.UTC(2026, 10, 5, 18);

describe('the name a client registered with', () => {
    it('uses the registered name, trimmed', () => {
        expect(registeredName({ clientId: 'a', clientName: '  ChatGPT ' })).toBe('ChatGPT');
    });

    it('falls back to the client website, then the callback host', () => {
        expect(registeredName({ clientId: 'a', clientUri: 'https://opencode.ai/' })).toBe('opencode.ai');
        expect(
            registeredName({ clientId: 'a', redirectUris: ['https://chatgpt.com/connector/oauth/x'] })
        ).toBe('chatgpt.com');
    });

    it('says so when there is nothing to go on', () => {
        expect(registeredName({ clientId: 'a', clientName: '  ', redirectUris: ['not a url'] })).toBe(
            'Unnamed client'
        );
    });
});

describe('display names', () => {
    it('leaves a name alone when nothing else shares it', () => {
        const names = displayNames([
            { clientId: 'a', clientName: 'ChatGPT', promotedAt: oct6 },
            { clientId: 'b', clientName: 'Perplexity', promotedAt: nov5 },
        ]);

        expect(names.get('a')).toBe('ChatGPT');
        expect(names.get('b')).toBe('Perplexity');
    });

    it('tells same-named clients apart by when they were connected', () => {
        const names = displayNames([
            { clientId: 'f583d129', clientName: 'Claude', promotedAt: oct6 },
            { clientId: '134239e3', clientName: 'Claude', promotedAt: nov5 },
        ]);

        expect(names.get('f583d129')).toBe('Claude · connected Oct 6');
        expect(names.get('134239e3')).toBe('Claude · connected Nov 5');
    });

    /** The case that prompted this: two "Courier CLI" clients, both from Oct 6. */
    it('adds the start of the id when the date does not separate them either', () => {
        const names = displayNames([
            { clientId: '6cb35f3b-cc58', clientName: 'Courier CLI', promotedAt: oct6 },
            { clientId: 'd4a8d62c-4c2f', clientName: 'Courier CLI', promotedAt: oct6 + 3600_000 },
            { clientId: '68db3ede-61d9', clientName: 'Courier CLI (ai-stack)', promotedAt: nov5 },
        ]);

        expect(names.get('6cb35f3b-cc58')).toBe('Courier CLI · connected Oct 6 · 6cb3');
        expect(names.get('d4a8d62c-4c2f')).toBe('Courier CLI · connected Oct 6 · d4a8');
        expect(names.get('68db3ede-61d9')).toBe('Courier CLI (ai-stack)');
    });

    it('uses the id directly when there is no connection date', () => {
        const names = displayNames([
            { clientId: 'aaaa1111', clientName: 'Old client' },
            { clientId: 'bbbb2222', clientName: 'Old client' },
        ]);

        expect(names.get('aaaa1111')).toBe('Old client · aaaa');
        expect(names.get('bbbb2222')).toBe('Old client · bbbb');
    });

    it('shows a name the owner chose, exactly as chosen', () => {
        const names = displayNames([
            { clientId: 'a', clientName: 'Courier CLI', label: 'High Gain Design sweep', promotedAt: oct6 },
            { clientId: 'b', clientName: 'Courier CLI', promotedAt: oct6 },
        ]);

        expect(names.get('a')).toBe('High Gain Design sweep');
        // Its twin no longer collides with anything, so it needs no suffix.
        expect(names.get('b')).toBe('Courier CLI');
    });

    it('still separates an unnamed client from one the owner named the same', () => {
        const names = displayNames([
            { clientId: 'a', clientName: 'Claude', label: 'Claude', promotedAt: oct6 },
            { clientId: 'b', clientName: 'Claude', promotedAt: nov5 },
        ]);

        expect(names.get('a')).toBe('Claude');
        expect(names.get('b')).toBe('Claude · connected Nov 5');
    });
});
