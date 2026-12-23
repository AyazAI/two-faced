# Two-Faced

**One picture, two faces. Up close it's a stone soldier. From across the room it's a lion.**

![A small framed picture on a gallery wall looks like a lion. Walking closer, it turns into a terracotta soldier.](demo.gif)

Nothing in the picture changes. Only your distance does. Walk around the gallery, then make one from your own two photos: you and your cat, you and your dad, your boss and an owl.

Try the [live demo](https://ayazai.github.io/two-faced/), or download this repository and open `index.html`. No server, no account, no API key.

**Your photos stay on your device.** The page's own security rule blocks it from contacting any website.

## Make a good one

- Use two faces looking straight at the camera, close to the same size and tilt.
- Black and white hides the far face better. Untick **Colour**.
- For the far photo, choose something with bold shapes: a mane, stripes, dark eyes, big hair.
- Then look at it small and big, print it and hang it in a corridor, or save the walking video.

## How it works

Your eyes lose fine lines with distance and keep the big soft shapes. So the page takes only the fine lines from one photo and only the soft shapes from the other, and adds them. These are called [hybrid images](https://history.siggraph.org/?p=113537), introduced by Aude Oliva, Antonio Torralba and Philippe Schyns in 2006.

The hard part is lining the faces up, because a second pair of eyes gives the trick away. The page does it in three steps:

1. **Find the face.** Google's MediaPipe Face Landmarker, a small neural network, runs in your browser. It was made for people, so the page shows it each photo 20 ways (sizes, stretched, mirrored) and trusts an answer only if it comes up at least twice.
2. **Line up.** Eyes land on eyes and mouth on mouth. It then looks for a crop that both photos can fill.
3. **Blend.** It evens out the fine lines so the whole near face reads, not just the sharpest bits.

If no face is found, you drag three dots onto the eyes and mouth. The four samples use dots placed by hand.

## How often does it find the face?

I tried it on photos from Open Images and checked the dots by looking:

| Photos | Face found | Where the dots landed |
|---|---|---|
| 45 photos with one large human face (a few were dolls, masks or paintings) | 43 | on the eyes and mouth, but rough on faces turned sideways |
| 34 animals, statues and one painting | 11 | eyes right in all 11; on some dogs the mouth dot sat on the nose |

So expect to place the dots yourself for most cats, lions and sheep. Dogs often work.

## What to expect

- Where it flips depends on your screen, your eyesight and how big the picture is. No people were tested; the **How far before it changes** slider is there to tune it by eye.
- The test script checks the trick by numbers. Shrunk to 24 pixels, all four samples match the far photo (correlation 0.98) and not the near one (0.23 or less). In their fine lines it is the other way round (0.70 to 0.94 against 0.06 or less).
- The first photo you add loads the face finder, about 8 MB compressed. After that it is quick.
- Tested in Chrome, at desktop and phone sizes.

## Use the code

```
node test/test.js            # npm i playwright first, set CHROME to your browser if needed
node tools/pack-photos.js    # after changing photos/
node tools/film.js demo.mp4  # film the demo again
```

The illusion is [`src/blend.js`](src/blend.js), with no dependencies: `Blend.prepare(near, far)`, then `Blend.render(...)`. To rebuild the face finder, get [face_landmarker.task](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task) and see [`tools/pack-face-model.js`](tools/pack-face-model.js).

## Other hybrid image projects

This is a well-loved trick and a common computer vision class assignment. [rhthomas/hybrid-images](https://github.com/rhthomas/hybrid-images) is a clear Python version for the command line. This one adds the face matching and runs in a browser.

## Credits

Sample photos are from [Open Images](https://storage.googleapis.com/openimages/web/index.html), all [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). They are cropped, resized and blended here:

[terracotta soldier](https://www.flickr.com/photos/magnusbuseth/3207631888) by Magnus Buseth, [lion](https://www.flickr.com/photos/wildlife_encounters/15379830926) by Steve Slater, [Samoyed](https://www.flickr.com/photos/mehgrapher/7899557632) by Lauren Liston, [white tiger](https://www.flickr.com/photos/smwhang/3621669149) by sung ming whang, [cat](https://www.flickr.com/photos/11747587@N08/14319102927) by LilyRose97, [owl](https://www.flickr.com/photos/donbecker/14045970300/) by Don Becker, [dog](https://www.flickr.com/photos/t_talan/4989296508) by AlanLZY, [fox](https://www.flickr.com/photos/86624586@N00/513414135) by Kevin Walsh.

[MediaPipe](https://github.com/google-ai-edge/mediapipe) is by Google, Apache 2.0. Typefaces are Gloock and Familjen Grotesk, both SIL Open Font License. The code is MIT.
