import type { Profile, ProfileDetails, ProfileSettings } from './model';

export interface ProfileRepository {
  get(): Promise<Profile>;
  saveDetails(details: ProfileDetails): Promise<ProfileDetails>;
  saveSettings(patch: Partial<ProfileSettings>): Promise<ProfileSettings>;
  /** Signs another phone out. The current phone signs out from the session instead. */
  removeDevice(deviceId: string): Promise<void>;
  /** Uploads a JPEG or PNG, base64-encoded; returns the new signed photo URL. */
  setPhoto(base64: string, contentType: string): Promise<string | null>;
  removePhoto(): Promise<void>;
}
