export interface ProfileResponse {
    id: number;
    username: string;
    contribution: number;
    createdAt: string;
}

export interface ProfileData {
    id: number;
    username: string;
    contribution: number;
    createdAt: Date;
}

export interface MiniProfile {
    id: number;
    username: string;
}

export function unpackProfile(profile: ProfileResponse): ProfileData {
    return {
        id: profile.id,
        username: profile.username,
        contribution: profile.contribution,
        createdAt: new Date(profile.createdAt),
    }
}