
import { useState, useEffect } from 'react';
import './App.css';


// Consulta SPARQL para eventos históricos aptos para niños en español
const SPARQL_QUERY = `
SELECT ?evento ?eventoLabel ?fecha ?descripcion ?imagen WHERE {
  ?evento wdt:P31/wdt:P279* wd:Q1190554.
  OPTIONAL { ?evento wdt:P585 ?fecha. }
  OPTIONAL { ?evento schema:description ?descripcion. FILTER(LANG(?descripcion) = "es") }
  OPTIONAL { ?evento wdt:P18 ?imagen. }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "es". }
}
LIMIT 500`;

async function fetchWikidataEvents(limit = 2) {
  const url = 'https://query.wikidata.org/sparql';
  const query = `SELECT ?evento ?eventoLabel ?fecha ?descripcion ?imagen WHERE {
    ?evento wdt:P31/wdt:P279* wd:Q1190554.
    OPTIONAL { ?evento wdt:P585 ?fecha. }
    OPTIONAL { ?evento schema:description ?descripcion. FILTER(LANG(?descripcion) = "es") }
    OPTIONAL { ?evento wdt:P18 ?imagen. }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "es". }
  }
  LIMIT ${limit}`;
  const params = new URLSearchParams({
    query,
    format: 'json',
  });
  try {
    const res = await fetch(`${url}?${params.toString()}`);
    const data = await res.json();
    const events = data.results.bindings
      .filter(ev => ev.fecha && ev.eventoLabel && ev.descripcion)
      .map(ev => ({
        name: ev.eventoLabel.value,
        year: parseInt(ev.fecha.value.slice(0, 4)),
        explanation: ev.descripcion.value,
        image: ev.imagen ? ev.imagen.value : '/event_images/placeholder.jpg',
      }));
    return events;
  } catch (e) {
    return null;
  }
}

function shuffle(array) {
  // Algoritmo de Fisher-Yates
  let arr = array.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}






function App() {
  const [score, setScore] = useState(() => {
    const saved = localStorage.getItem('quiz_score');
    return saved ? parseInt(saved, 10) : 0;
  });
  const [currentPair, setCurrentPair] = useState([]); // [a, b]
  const [showResult, setShowResult] = useState(false);
  const [resultText, setResultText] = useState('');
  const [dragged, setDragged] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Traer dos eventos al iniciar y cada vez que se acierta
  const fetchPair = async () => {
    setLoading(true);
    setError(null);
    const events = await fetchWikidataEvents(2);
    if (!events || events.length < 2) {
      setError('No se pudieron cargar eventos. Intenta de nuevo.');
      setCurrentPair([]);
    } else {
      setCurrentPair(shuffle(events));
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchPair();
  }, []);

  useEffect(() => {
    localStorage.setItem('quiz_score', score);
  }, [score]);

  if (loading) return <div>Cargando preguntas desde Wikidata...</div>;
  if (error) return <div>{error}</div>;
  if (!currentPair.length) return <div>No se encontraron preguntas.</div>;

  const [a, b] = currentPair;

  // Drag & Drop handlers
  const handleDragStart = (event, eventObj) => {
    setDragged(eventObj);
  };

  const handleDrop = (side) => {
    if (!dragged) return;
    const correct = a.year < b.year ? a : b;
    const selected = dragged;
    if ((side === 'left' && selected === a) || (side === 'right' && selected === b)) {
      if (selected === correct) {
        setScore(score + 1);
        setResultText('¡Correcto!');
        setShowResult(true);
        setTimeout(() => {
          setShowResult(false);
          fetchPair();
        }, 1200);
      } else {
        setScore(score > 0 ? score - 1 : 0);
        setResultText(
          `Incorrecto.\n${a.name}: ${a.year}. ${a.explanation}\n${b.name}: ${b.year}. ${b.explanation}`
        );
        setShowResult(true);
        // No avanza hasta acertar
      }
    }
    setDragged(null);
  };

  return (
    <div className="quiz-container">
      <h1>¿Qué ocurrió antes?</h1>
      <div className="score">Puntaje: {score}</div>
      <div className="drag-quiz">
        <div
          className="drop-zone left"
          onDragOver={e => e.preventDefault()}
          onDrop={() => handleDrop('left')}
        >
          <span>Arrastra aquí si crees que esta fue antes</span>
        </div>
        <div className="options">
          <div
            className="option-card"
            draggable
            onDragStart={e => handleDragStart(e, a)}
          >
            <img src={a.image} alt={a.name} className="event-img" />
            <div className="event-title">{a.name}</div>
            <div className="event-explanation">{a.explanation}</div>
          </div>
          <div className="vs">VS</div>
          <div
            className="option-card"
            draggable
            onDragStart={e => handleDragStart(e, b)}
          >
            <img src={b.image} alt={b.name} className="event-img" />
            <div className="event-title">{b.name}</div>
            <div className="event-explanation">{b.explanation}</div>
          </div>
        </div>
        <div
          className="drop-zone right"
          onDragOver={e => e.preventDefault()}
          onDrop={() => handleDrop('right')}
        >
          <span>Arrastra aquí si crees que esta fue antes</span>
        </div>
      </div>
      {showResult && (
        <div className="result">
          {resultText.split('\n').map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </div>
      )}
    </div>
  );
}

export default App;
