// amplify_outputs.json is written by the Amplify build; it is absent in a fresh clone.
const files = import.meta.glob('../../amplify_outputs.json', { eager: true })
export default Object.values(files)[0]?.default?.custom ?? {}
