
import { Client, EmbedBuilder } from 'discord.js';
import { ApiClient, HelixStream, HelixUser } from '@twurple/api';
import { RefreshingAuthProvider } from '@twurple/auth';
import type { AccessToken } from '@twurple/auth';
import { EventSubWsListener } from '@twurple/eventsub-ws';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { resolve } from 'node:path';

const TOKEN_FILE = resolve(
    process.cwd(),
    'twitch-tokens.json'
);

const salons_ids = ["1503107489481232597", "1275166778963660900"];

function env(key: string): string {
    const value = process.env[key];

    if (!value) {
        throw new Error(`Variable manquante : ${key}`);
    }

    return value;
}

export async function startTwitch(client: Client) {
    const authProvider = new RefreshingAuthProvider({
        clientId: env('TWITCH_CLIENT_ID'),
        clientSecret: env('TWITCH_CLIENT_SECRET')
    });

    // Sauvegarde des tokens renouvelés
    authProvider.onRefresh(async (_, tokens) => {
        try {
            await writeFile(
                `${TOKEN_FILE}.tmp`,
                JSON.stringify(tokens, null, 2),
                { mode: 0o600 }
            );

            await rename(`${TOKEN_FILE}.tmp`, TOKEN_FILE);

            console.log('[Twitch] Tokens renouvelés');
        } catch {
            console.error('[Twitch] Échec de sauvegarde des tokens');
        }
    });

    let tokenData: AccessToken;

    try {
        tokenData = JSON.parse(
            await readFile(TOKEN_FILE, 'utf8')
        );
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
            throw error;
        }

        tokenData = {
            accessToken: env('TWITCH_ACCESS_TOKEN'),
            refreshToken: env('TWITCH_REFRESH_TOKEN'),
            expiresIn: 0,
            obtainmentTimestamp: 0,
            scope: []
        };
    }

    await authProvider.addUserForToken(tokenData);

    const apiClient = new ApiClient({ authProvider });

    const user = await apiClient.users.getUserByName(
        env('TWITCH_USERNAME')
    );

    if (!user) {
        throw new Error('Utilisateur Twitch introuvable');
    }

    const listener = new EventSubWsListener({
        apiClient
    });

    let lastStreamId: string | null = null;

    listener.onStreamOnline(user.id, async (event) => {
        if (lastStreamId === event.id) return;

        lastStreamId = event.id;

        try {
            const stream = await event.getStream();
            const embed = createLiveEmbed(user, stream);

            
            for (const channelId of new Set(salons_ids)) {
                try {
                    const channel = await client.channels.fetch(channelId);

                    if (!channel || !channel.isTextBased() || !('send' in channel)) {
                        console.warn(`[Twitch] Salon invalide : ${channelId}`);
                        continue;
                    }

                    await channel.send({
                        content: `**${user.displayName} est en live !**`,
                        embeds: [embed],
                    });

                    console.log(`[Twitch] Notification envoyée : ${channelId}`);

                } catch (error) {
                    console.error(
                        `[Twitch] Erreur dans le salon ${channelId}`,
                        error
                    );
                }
            }

        } catch (error) {
            lastStreamId = null;
            console.error('[Twitch] Erreur notification', error);
        }
    });

    listener.onStreamOffline(user.id, () => {
        console.log('[Twitch] Live terminé');
    });

    listener.start();

    console.log(
        `[Twitch] Surveillance de ${user.displayName} démarrée`
    );

    return listener;
}


function createLiveEmbed(
    user: HelixUser,
    stream: HelixStream | null
): EmbedBuilder {
    const embed = new EmbedBuilder()
        .setColor('#0F5C46')
        .setAuthor({
            name: `${user.displayName} est en live !`,
            iconURL: user.profilePictureUrl
        })
        .setTitle(stream?.title || 'Je suis en live !')
        .setURL(`https://www.twitch.tv/${user.name}`)
        .setThumbnail(user.profilePictureUrl)
        .addFields(
            {
                name: 'Jeu',
                value: stream?.gameName || '---',
                inline: true
            }
        )
        .setFooter({
            text: 'Twitch • Notification de live'
        })
        .setTimestamp();

    if (stream) {
        embed.setImage(
            `${stream.getThumbnailUrl(1280, 720)}?t=${Date.now()}`
        );
    }

    return embed;
}
