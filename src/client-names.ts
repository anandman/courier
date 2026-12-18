/**
 * What to call each client in Courier's settings.
 *
 * A client names itself when it registers, and that name is all Courier used
 * to show. Several installs of the same software then look identical -- three
 * "Courier CLI" cards, four "Claude" -- and per-client permissions are only as
 * safe as a person's ability to tell the clients apart. On 2026-12-17 a save
 * meant for one CLI landed on its twin and blocked a running job's calendar.
 *
 * Two things fix that. The owner can set a name (a label, kept beside the
 * registered name rather than replacing it). Failing that, the name is derived
 * here, at render time, and never stored: a better rule later improves every
 * existing client instead of only the ones that register after it.
 */

export interface NameableClient {
    clientId: string;
    /** Set by the owner in Courier settings. Wins when present. */
    label?: string;
    /** What the client called itself at registration. */
    clientName?: string;
    clientUri?: string;
    redirectUris?: readonly string[];
    /** When an owner first authorized it: the "connected" date. */
    promotedAt?: number;
}

const UNNAMED = 'Unnamed client';

/** Longest name an owner may set; enough to describe, short enough to scan. */
export const MAX_LABEL_LENGTH = 80;

function hostOf(url: string | undefined): string | undefined {
    if (!url) return undefined;
    try {
        return new URL(url).host || undefined;
    } catch {
        return undefined;
    }
}

/** The name the client gave itself, or the best stand-in for one. */
export function registeredName(client: NameableClient): string {
    return (
        client.clientName?.trim() ||
        hostOf(client.clientUri) ||
        hostOf(client.redirectUris?.[0]) ||
        UNNAMED
    );
}

function connectedOn(timestamp: number): string {
    return new Date(timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** Groups items by key, keeping only the groups with more than one member. */
function collisions<T>(items: readonly T[], key: (item: T) => string): T[][] {
    const groups = new Map<string, T[]>();
    for (const item of items) {
        const k = key(item);
        groups.set(k, [...(groups.get(k) ?? []), item]);
    }
    return [...groups.values()].filter((group) => group.length > 1);
}

/**
 * A name for every client in the list, distinct wherever Courier can make it so.
 *
 * Pass every client that appears on one page together: whether a name needs
 * disambiguating depends on what else is listed beside it.
 *
 * An owner's label is shown exactly as written and never suffixed -- it is
 * theirs. Unlabelled clients that share a name with anything else listed get
 * the date they were connected, then the start of their id if the date does
 * not separate them either.
 */
export function displayNames(clients: readonly NameableClient[]): Map<string, string> {
    const names = new Map<string, string>();
    for (const client of clients) {
        names.set(client.clientId, client.label?.trim() || registeredName(client));
    }

    const unlabelled = (group: NameableClient[]) => group.filter((client) => !client.label?.trim());

    for (const group of collisions(clients, (client) => names.get(client.clientId)!)) {
        for (const client of unlabelled(group)) {
            // No date to go on (clients promoted before it was recorded): the
            // id is the only thing that separates it, so use that straight away
            // rather than leaving it as the bare shared name.
            const suffix =
                client.promotedAt !== undefined
                    ? `connected ${connectedOn(client.promotedAt)}`
                    : client.clientId.slice(0, 4);
            names.set(client.clientId, `${names.get(client.clientId)} · ${suffix}`);
        }
    }

    for (const group of collisions(clients, (client) => names.get(client.clientId)!)) {
        for (const client of unlabelled(group)) {
            names.set(client.clientId, `${names.get(client.clientId)} · ${client.clientId.slice(0, 4)}`);
        }
    }

    return names;
}
