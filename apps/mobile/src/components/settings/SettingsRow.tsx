import { type ProBenefit } from '@langx/shared'
import { type ImageSourcePropType } from 'react-native'
import contrastIcon from '../../../assets/icons/previews/contrast.png'
import darkIcon from '../../../assets/icons/previews/dark.png'
import defaultIcon from '../../../assets/icons/previews/default.png'
import enamelPinIcon from '../../../assets/icons/previews/enamel-pin.png'
import feltStitchIcon from '../../../assets/icons/previews/felt-stitch.png'
import indigoDyeIcon from '../../../assets/icons/previews/indigo-dye.png'
import iznikTileIcon from '../../../assets/icons/previews/iznik-tile.png'
import lacquerGoldIcon from '../../../assets/icons/previews/lacquer-gold.png'
import linocutIcon from '../../../assets/icons/previews/linocut.png'
import marquetryIcon from '../../../assets/icons/previews/marquetry.png'
import mosaicIcon from '../../../assets/icons/previews/mosaic.png'
import newYearIcon from '../../../assets/icons/previews/new-year.png'
import nightHoopIcon from '../../../assets/icons/previews/night-hoop.png'
import origamiFoldIcon from '../../../assets/icons/previews/origami-fold.png'
import paperCutIcon from '../../../assets/icons/previews/paper-cut.png'
import proIcon from '../../../assets/icons/previews/pro.png'
import splitIcon from '../../../assets/icons/previews/split.png'
import stainedGlassIcon from '../../../assets/icons/previews/stained-glass.png'
import wovenReedIcon from '../../../assets/icons/previews/woven-reed.png'
import type { AppIcon } from '../../lib/appIconList'
import { type MessageKey } from '../../i18n'
import { type ThemePreference } from '../../lib/theme'

/** Keys, not words: a module constant is fixed at import time. */
export const THEME_LABELS: Record<ThemePreference, MessageKey> = {
  auto: 'theme.autoSystem',
  light: 'theme.light',
  dark: 'theme.dark',
}

/**
 * The name of each benefit, keyed off the shared lists so a benefit added to
 * either list without a name here stops this file compiling — the same
 * enforcement the paywall uses. The keys are the paywall's own, so the plan
 * page cannot call a benefit one thing and the paywall another.
 */
export const BENEFIT_TITLE: Record<ProBenefit, MessageKey> = {
  unlimitedInitiations: 'paywall.unlimitedChats',
  advancedFilters: 'paywall.advancedFilters',
  boostedProfile: 'paywall.boostedProfile',
  sendTranslation: 'paywall.sendTranslation',
  deckExport: 'paywall.deckExport',
  translationQuota: 'paywall.translationQuota',
  learningLanguages: 'paywall.learningLanguages',
  monthlyTokens: 'paywall.monthlyTokens',
  partnerGift: 'paywall.partnerGift',
  welcomePack: 'paywall.welcomePack',
  profileViewerIdentities: 'paywall.whoViewed',
  incognito: 'paywall.incognito',
  nearby: 'paywall.nearby',
  copilot: 'paywall.copilot',
}

/**
 * Imported statically, because Metro resolves an image at build time: a path
 * assembled at runtime resolves to nothing. 240 px copies of the native
 * icons, not the 1024 px masters: the picker draws seventeen at once, and
 * seventeen decoded 1024 squares is 70 MB for tiles 60 points wide.
 */
export const ICON_PREVIEWS: Record<AppIcon, ImageSourcePropType> = {
  default: defaultIcon,
  dark: darkIcon,
  split: splitIcon,
  contrast: contrastIcon,
  paperCut: paperCutIcon,
  feltStitch: feltStitchIcon,
  wovenReed: wovenReedIcon,
  linocut: linocutIcon,
  iznikTile: iznikTileIcon,
  lacquerGold: lacquerGoldIcon,
  stainedGlass: stainedGlassIcon,
  nightHoop: nightHoopIcon,
  indigoDye: indigoDyeIcon,
  marquetry: marquetryIcon,
  mosaic: mosaicIcon,
  origamiFold: origamiFoldIcon,
  enamelPin: enamelPinIcon,
  pro: proIcon,
  newYear: newYearIcon,
}
