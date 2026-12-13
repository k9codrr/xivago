/** The 1200x630 link-preview card: scene behind, QR-style card with the face, name on the right. Pure markup for next/og. */
export function PreviewCard({
  bg,
  card,
  avatar,
  name,
  subtitle,
  initial,
}: {
  bg: string | null;
  card: string | null;
  avatar: string | null;
  name: string;
  subtitle: string;
  initial: string;
}) {
  return (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#0e0e10" }}>
        {bg ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={bg} alt="" width={1200} height={630} style={{ position: "absolute", inset: 0 }} />
        ) : (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              background: "radial-gradient(90% 90% at 20% 30%, #3b2a6b, #0e0e10 70%)",
            }}
          />
        )}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            background: "linear-gradient(90deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.35) 45%, rgba(0,0,0,0.7) 100%)",
          }}
        />

        <div style={{ position: "relative", display: "flex", alignItems: "center", width: "100%", padding: "0 80px", gap: 64 }}>
          {/* The QR card, with the face in the middle */}
          <div
            style={{
              position: "relative",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 380,
              height: 380,
              borderRadius: 46,
              overflow: "hidden",
              border: "3px solid rgba(255,255,255,0.75)",
              background: "linear-gradient(135deg, #2a2440, #7c3aed)",
              boxShadow: "0 30px 70px rgba(0,0,0,0.55)",
            }}
          >
            {card && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={card} alt="" width={380} height={380} style={{ position: "absolute", inset: 0 }} />
            )}
            {avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatar}
                alt=""
                width={170}
                height={170}
                style={{ borderRadius: 999, border: "6px solid #fff", objectFit: "cover" }}
              />
            ) : (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 170,
                  height: 170,
                  borderRadius: 999,
                  border: "6px solid #fff",
                  background: "rgba(0,0,0,0.45)",
                  color: "#fff",
                  fontSize: 80,
                  fontWeight: 700,
                }}
              >
                {initial}
              </div>
            )}
          </div>

          <div style={{ display: "flex", flexDirection: "column", flex: 1, color: "#fff" }}>
            <div style={{ display: "flex", fontSize: 68, fontWeight: 700, lineHeight: 1.05, letterSpacing: -1.5 }}>
              {name.length > 28 ? `${name.slice(0, 27)}…` : name}
            </div>
            <div style={{ display: "flex", marginTop: 14, fontSize: 32, color: "rgba(255,255,255,0.75)" }}>
              {subtitle.length > 40 ? `${subtitle.slice(0, 39)}…` : subtitle}
            </div>
            <div
              style={{
                display: "flex",
                alignSelf: "flex-start",
                marginTop: 44,
                padding: "14px 28px",
                borderRadius: 999,
                background: "rgba(0,0,0,0.55)",
                border: "1px solid rgba(255,255,255,0.18)",
                fontSize: 28,
                fontWeight: 600,
              }}
            >
              Scan &amp; find on xivago
            </div>
          </div>
        </div>
      </div>
  );
}
