import { SiteMasthead } from "@/components/SiteMasthead";
import { TAG_LABELS, TAG_VOCAB } from "@/lib/tags";

export const metadata = {
  title: "About · Sono Zurich",
  description:
    "How Sono Zurich maps, records, explores, and archives the soundscapes of Zurich.",
};

export default function AboutPage() {
  return (
    <div className="about-page">
      <SiteMasthead />
      <article className="about">
        <p className="about__lede">
          Sono Zurich is an archival sound project. People record short ambient
          clips on a public map of the city. Each clip is stored on a one-metre
          grid, tagged, and available to listen from the map, from Explore, or
          from the archive.
        </p>

        <section>
          <h2>Map</h2>
          <p>
            The map is the home of the project. It is cropped to Zurich, with an
            isometric north view, sage parks, teal water, and slightly darker grey streets.
            Place names outside the municipality are hidden.
          </p>
          <p>
            The standing-wave pin is the current location. Drag it to choose
            where you record or where Explore listens. Dark spots on the map
            are cells that already hold a recording. Click a spot to open the
            listen dock; a cluster zooms in until you can pick one cell.
          </p>
          <p>
            The one-metre grid is a storage model only. It is not drawn on the
            map. Coordinates are snapped in Swiss LV95 metres (EPSG:2056) after
            GPS (WGS84) capture.
          </p>
        </section>

        <section>
          <h2>Rec</h2>
          <p>
            Rec opens the recording dock. Place the pin by dragging it, using
            your location, or searching an address in Zurich. Then record up to
            30 seconds of ambient sound, preview it, discard, or save.
          </p>
          <p>
            Save stores the clip on the one-metre cell under the pin, with the
            browser, operating system, microphone label, and sample rate
            reported at record time. After upload, a tagger suggests scene tags
            and measures loudness. Playback is levelled in the browser; the
            original file is never rewritten. If tagging fails, the recording
            is still kept.
          </p>
        </section>

        <section>
          <h2>Explore</h2>
          <p>
            Explore turns the pin into a listener. Drag it through the city:
            up to three nearest recordings within 80 metres mix together, fading
            with distance. A quiet brown-noise bed keeps the city from going
            silent when nothing is nearby.
          </p>
          <p>
            The map tilts further, the pin breathes, and Rec recedes. Click
            Explore again to leave. Rec and listening on a cell close Explore.
          </p>
        </section>

        <section>
          <h2>Archive</h2>
          <p>
            Archive lists every recording as a catalogue. Filter by date range
            and tag. Sort by date, time of day, Stadtkreis, or address.
            Group by none, Stadtkreis, date, or time. Each row shows when it
            was made, the reverse-geocoded address, the Kreis, the device, and
            tags. Play a row to hear it at the same playback level as the map.
            An optional account on Archive keeps your clips together across
            devices so you can filter Mine and download them. The map itself
            stays public; nobody has to sign in to record or listen.
          </p>
        </section>

        <section>
          <h2>Listen and tags</h2>
          <p>
            The listen dock on the map plays clips in a cell, shows device and
            time, and lets you edit tags. Tags are a closed vocabulary:
          </p>
          <ul>
            {TAG_VOCAB.map((tag) => (
              <li key={tag}>{TAG_LABELS[tag]}</li>
            ))}
          </ul>
          <p>
            Suggested tags come from the audio. Your edits replace them for
            that recording. Filter the archive by the same list.
          </p>
        </section>

        <section>
          <h2>What is stored</h2>
          <p>
            Audio (up to 30 seconds), cell location, time, optional duration,
            suggested and chosen tags, loudness and playback gain, and device
            metadata from the recorder. Addresses are reverse-geocoded for
            display. The map is not a scientific drawing of the grid; the
            database is.
          </p>
        </section>
      </article>
    </div>
  );
}
