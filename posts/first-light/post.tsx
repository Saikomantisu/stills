import { At, Grain, Headline, Horizon, Lockup, Post, brand } from 'stills'

const FirstLight = () => (
  <Post>
    <Horizon y={845} radius={1200} color={brand.color} height={370} />
    <At x={72} y={72}><Lockup height={50} /></At>
    <At x={604} y={294} w={230} h={230} style={{
      borderRadius: '50%',
      boxShadow: 'inset -14px -24px 2px #e0edff',
      transform: 'rotate(25deg)',
    }} />
    <At x={72} bottom={104}>
      <Headline fit={936} weight={360} tracking={-0.05}>First light</Headline>
    </At>
    <Grain amount={0.1} />
  </Post>
)

export default [FirstLight]
