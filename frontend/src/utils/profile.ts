export interface ProfileResponse {
    id: number;
    username: string;
    rating: number;
    createdAt: string;
}

export interface ProfileData {
    id: number;
    username: string;
    rating: number;
    createdAt: Date;
}

export function unpackProfile(profile: ProfileResponse): ProfileData {
    return {
        id: profile.id,
        username: profile.username,
        rating: profile.rating,
        createdAt: new Date(profile.createdAt),
    }
}