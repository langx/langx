import { defaultAvatarRev, type DefaultAvatar } from '@langx/shared'
import { router } from 'expo-router'
import { useState } from 'react'
import { ApiRequestError } from '../../src/api/client'
import {
  useMe,
  usePickDefaultAvatar,
  useUpdateProfile,
  useUploadAvatar,
} from '../../src/api/queries'
import { DefaultAvatarPickerSheet } from '../../src/components/me/DefaultAvatarPickerSheet'
import { PhotoV3 } from '../../src/components/onboarding/PhotoV3'
import { track } from '../../src/lib/analytics'
import { showAlert } from '../../src/lib/alert'
import { pickImageAsset } from '../../src/lib/pickMediaAsset'
import { ownDefaultAvatar, pickerFaces, sameFace } from '../../src/lib/defaultAvatar'
import { useT } from '../../src/i18n'
import { useScreenInteractive } from '../../src/hooks/useScreenInteractive'

/**
 * The last step, and both halves of it are skippable.
 *
 * The avatar and the bio are the two things that make a first impression.
 * Without them a new account arrives in discovery as a letter on a grey circle
 * with nothing to open with, which is the worst possible first impression in a
 * product whose whole mechanic is strangers choosing each other. Interests
 * wait for the profile editor — v3 keeps this step to the two.
 *
 * v3 claims the username *before* this screen, so the profile already exists
 * when it opens. The picture therefore goes through the same upload-and-confirm
 * the profile editor uses, and the bio is a plain `PATCH /profiles/me` — nothing
 * rides in the draft any more, which is also why there is no way back: the
 * claim behind this screen cannot be undone.
 */
export default function PhotoStep() {
  useScreenInteractive()
  const t = useT()

  const me = useMe()
  const uploadAvatar = useUploadAvatar()
  const updateProfile = useUpdateProfile()
  const [bio, setBio] = useState('')
  const [saving, setSaving] = useState(false)
  const uploading = uploadAvatar.isPending
  // v3's drawn-face picker: what is worn, and what is selected but not yet saved.
  const pickDefaultAvatar = usePickDefaultAvatar()
  const [chosen, setChosen] = useState<DefaultAvatar | undefined>(undefined)
  const [seeAll, setSeeAll] = useState(false)

  async function pickPhoto(): Promise<void> {
    const picked = await pickImageAsset({ allowsEditing: true, aspect: [1, 1] })
    if (picked.status === 'denied') {
      void showAlert(
        picked.source === 'camera' ? t('media.cameraTitle') : t('onboarding.photoUnavailable'),
        picked.source === 'camera' ? t('media.cameraPermission') : t('onboarding.photoPermission'),
      )
      return
    }
    if (picked.status === 'unsupported') {
      void showAlert(t('errors.uploadFailed'), t('errors.attachmentUnsupported'))
      return
    }
    if (picked.status === 'cancelled') return

    try {
      await uploadAvatar.mutateAsync(picked.image)
    } catch (caught) {
      // The same split the profile editor makes: storage may simply not be
      // configured on this instance, which is not something to try again.
      void showAlert(
        t('errors.uploadFailed'),
        caught instanceof ApiRequestError && caught.code === 'INTERNAL'
          ? t('editProfile.storageUnconfigured')
          : t('onboarding.photoUploadFailed'),
      )
    }
  }

  /**
   * Saves the bio if there is one, then on to the finish screen. Skipping is
   * the same navigation without the save; the picture, if any, is already on
   * the profile.
   */
  async function finish(save: boolean): Promise<void> {
    // A drawn face selected in the row is saved by the yellow button only;
    // skipping keeps the face that was assigned.
    const worn = me.data ? ownDefaultAvatar(me.data) : undefined
    if (save && chosen && worn && !me.data?.avatarUrl && !sameFace(chosen, worn)) {
      setSaving(true)
      try {
        await pickDefaultAvatar.mutateAsync(chosen)
      } catch {
        setSaving(false)
        void showAlert(t('avatar.default.pickFailed'))
        return
      }
    }
    const text = bio.trim()
    if (save && text.length > 0) {
      setSaving(true)
      try {
        await updateProfile.mutateAsync({ bio: text })
      } catch {
        setSaving(false)
        void showAlert(t('editProfile.saveFailed'), t('common.retry'))
        return
      }
      // `saving` stays set: the screen is leaving, and resetting it in the same
      // tick as the `replace` below is a white page on Android
      // (`leavingScreenState.test.ts`).
    }
    track({
      // Skipping counts: the step is over either way, and the funnel is
      // measuring how many people reach the end, not how many upload a face.
      // `resumed` is always false — a picture never travels in the draft.
      name: 'onboarding_step_completed',
      properties: { step: 'photo', guest: false, resumed: false },
    })
    router.replace('/(onboarding)/done')
  }

  const avatarUrl = me.data?.avatarUrl
  const photoLabel = uploading
    ? t('onboarding.uploading')
    : avatarUrl
      ? t('onboarding.changePhoto')
      : t('onboarding.addPhoto')
  const worn = me.data ? ownDefaultAvatar(me.data) : undefined
  const selected = chosen ?? worn
  return (
    <>
      <PhotoV3
        avatarUrl={avatarUrl}
        displayName={me.data?.displayName ?? ''}
        seed={me.data?._id}
        defaultAvatarRev={selected ? defaultAvatarRev(selected) : undefined}
        picker={
          worn && selected
            ? {
                faces: pickerFaces(worn),
                selected,
                onSelect: setChosen,
                onSeeAll: () => setSeeAll(true),
              }
            : undefined
        }
        uploading={uploading}
        photoLabel={photoLabel}
        onPickPhoto={() => void pickPhoto()}
        bio={bio}
        onBio={setBio}
        saving={saving}
        onFinish={(save) => void finish(save)}
      />
      {me.data && worn ? (
        <DefaultAvatarPickerSheet
          visible={seeAll}
          seed={me.data._id}
          name={me.data.displayName}
          current={worn}
          // The sheet saves on its own; what it saved is now the face worn.
          onClose={() => {
            setSeeAll(false)
            setChosen(undefined)
          }}
        />
      ) : null}
    </>
  )
}
