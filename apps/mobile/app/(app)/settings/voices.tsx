import { VoiceCreditsScreenV3 } from '../../../src/screens/settings/VoiceCreditsScreenV3'

/**
 * Who recorded the voices that read messages aloud.
 *
 * This page is an obligation rather than a courtesy. Most of the models we
 * ship are CC0, MIT or Apache-2.0 and ask nothing of us; ten are CC-BY or
 * CC-BY-SA, which permit the use we make of them *on condition* that we say
 * whose recording it was. Without this screen those ten could not be shipped.
 *
 * Built from `attributedVoices()` rather than a list written out here, so a
 * voice added to `SPEECH_VOICES` under a licence that needs crediting is
 * credited by having been added — there is no second place to remember. A test
 * pins that every such voice carries an `attribution`.
 *
 * The rows are not translated. They are a person's name, a licence identifier
 * and the address of a dataset; translating a licence name is how an
 * attribution stops being one. The two sentences around them are.
 */
export default function VoiceCreditsScreenRoute() {
  return <VoiceCreditsScreenV3 />
}
