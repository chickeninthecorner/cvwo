export interface ProfileResponse {
    id: number;
    username: string;
    contribution: number;
    createdAt: string;
    accessLevel: string | null;
}

export interface Profile {
    id: number;
    username: string;
    contribution: number;
    createdAt: Date;
    accessLevel: string | null;
}

export interface MiniProfile {
    id: number;
    username: string;
}

export function unpackProfile(profile: ProfileResponse): Profile {
    return {
        ...profile,
        createdAt: new Date(profile.createdAt),
    }
}