export interface ProfileResponse {
    id: number;
    username: string;
    contribution: number;
    createdAt: string;
    accessLevel: string | null;
}

export interface ProfileData {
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

export function unpackProfile(profile: ProfileResponse): ProfileData {
    return {
        ...profile,
        createdAt: new Date(profile.createdAt),
    }
}