export const covers = ["#e0d9ff", "#ffe0cb", "#c4eedf"];
export function Cover({ index }: { index: number }) {
  return (
    <div className="cover" style={{ background: covers[index] }}>
      <svg
        viewBox="0 0 300 150"
        fill="none"
        stroke="#20201e"
        strokeWidth="2.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <defs>
          <path
            id={"spark" + index}
            d="M0 -11Q1 -1 9 0Q1 1 0 11Q-1 1 -9 0Q-1 -1 0 -11Z"
            fill="#20201e"
          />
        </defs>
        <use href={"#spark" + index} transform="translate(72 57) scale(.85)" />
        <use href={"#spark" + index} transform="translate(226 93) scale(.6)" />
        {index === 0 ? (
          <g transform="rotate(-10 150 75)">
            <path
              fill="#20201e"
              d="M205 73C205 99 181 116 151 116Q145 116 139 114L112 126L117 106C82 86 95 32 150 32C183 32 205 48 205 73Z"
            />
            <path
              fill="#fffdf6"
              d="M201 67C201 93 177 110 147 110Q141 110 135 108L108 120L113 100C78 80 91 26 146 26C179 26 201 42 201 67Z"
            />
            <g fill="#20201e">
              <ellipse cx="137" cy="58" rx="2.6" ry="6" />
              <ellipse cx="160" cy="58" rx="2.6" ry="6" />
            </g>
            <path d="M128 72Q147 101 169 72M125 74L131 69M166 69L172 74M211 48L223 39M214 59L230 57M204 38L210 23" />
            <path
              stroke="#fc9770"
              strokeWidth="5"
              d="M117 64L122 63M175 63L180 64"
            />
            <path d="M86 88l-8 2m14 7-8 6" />
          </g>
        ) : index === 1 ? (
          <g transform="rotate(9 150 75)">
            <path d="M105 55L86 47M109 42L99 29M99 69L89 70M209 46l8-6M211 57l15-3" />
            <path
              fill="#20201e"
              d="M155 126C128 106 98 87 102 59C106 30 140 27 154 51C170 23 207 31 207 60C207 84 176 113 155 126Z"
            />
            <path
              fill="#ff896f"
              d="M150 121C123 101 93 82 97 54C101 25 135 22 149 46C165 18 202 26 202 55C202 79 171 108 150 121Z"
            />
            <path stroke="white" strokeWidth="4.5" d="M108 54Q110 41 123 40" />
            <ellipse cx="138" cy="61" rx="2.5" ry="6" fill="#20201e" />
            <path d="M158 61q5-9 11 0M139 77q13 14 26-2" />
            <path d="M91 98q-11 4-5 10t12-3q3-9-12-15" />
          </g>
        ) : (
          <g transform="rotate(-15 150 75)">
            <path
              d="M99 46H210V66C195 66 195 90 210 90V111H99V91C114 91 114 67 99 67Z"
              fill="#20201e"
            />
            <path
              d="M95 40H206V60C191 60 191 84 206 84V105H95V85C110 85 110 61 95 61Z"
              fill="#ffdb75"
            />
            <path strokeDasharray="4 5" d="M174 41V104" />
            <path d="M184 53v38m7-32v27" strokeWidth="2" />
            <path
              fill="#fffdf6"
              d="M137 50L144 64L160 66L148 78L151 94L137 86L122 94L125 78L114 66L130 64Z"
            />
            <path d="M111 26l-5-9M101 29l-12-6M221 71l10-3M217 82l15 4M215 94l7 6M86 101q-15-12-22 0t9 4q8-8-8-16" />
          </g>
        )}
      </svg>
    </div>
  );
}
