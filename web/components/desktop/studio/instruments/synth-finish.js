// Both synths use the same case, molded caps and four encoder colors.
export const oled = {
  background: [12, 16, 17],
  ink: [216, 231, 232],
  trace: [37, 174, 236],
};

export const synthFinish = `
:host {
  --blue:rgb(${oled.trace});
  --green:#05d68b;
  --orange:#ff682d;
  --white:#fafaf5;
  --oled:rgb(${oled.background});
  --oled-ink:rgb(${oled.ink});
  --accidental:#22272b;
}
.instrument {
  --case:#dce0dc;
  --well:#dddeda;
  --cap:#eeefeb;
  --ink:#555c61;
  --rim:#5e6264;
  --edge:#b6bbb8;
  --lift:0 3px 0 #bdc2c0,0 8px 10px #242d3330,inset 0 1px 2px #ffffff;
  --lift-lo:0 1px 0 #b6bbb8,0 2px 3px #242d3320;
}
.instrument[data-finish=obsidian] {
  --case:#33373a;
  --well:#35383b;
  --cap:#4b4f51;
  --ink:#d3d8d8;
  --rim:#171a1c;
  --edge:#25292c;
  --lift:0 3px 0 #25292b,0 8px 10px #0005,inset 0 1px 2px #fff3;
  --lift-lo:0 1px 0 #25292b,0 2px 3px #0003;
}
`;
