import { useRef, useState } from 'react';

export interface WeatherWidgetProps {
  city: string;
  temp: number;
  condition: string;
}

const ICONS: Record<string, string> = {
  sunny: '☀️',
  cloudy: '☁️',
  rain: '🌧️',
  snow: '❄️',
  storm: '⛈️',
};

export function WeatherWidget({ city, temp, condition }: WeatherWidgetProps) {
  const rendersRef = useRef(0);
  rendersRef.current += 1;

  const [fahrenheit, setFahrenheit] = useState(false);
  const shown = fahrenheit ? Math.round(temp * 1.8 + 32) : temp;

  return (
    <div className="widget widget--weather">
      <span className="render-badge">Renders: {rendersRef.current}</span>
      <div className="widget__weather-row">
        <span className="widget__icon">
          {ICONS[condition.toLowerCase()] ?? '🌤️'}
        </span>
        <div>
          <div className="widget__city">{city}</div>
          <div className="widget__temp">
            {shown}°{fahrenheit ? 'F' : 'C'} · {condition}
          </div>
        </div>
      </div>
      <button
        type="button"
        className="widget__button"
        onClick={() => setFahrenheit((value) => !value)}
      >
        Переключить на °{fahrenheit ? 'C' : 'F'}
      </button>
    </div>
  );
}
