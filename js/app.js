document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("integralForm");
    const resultDiv = document.getElementById("result");

    form.addEventListener("submit", e => {
        e.preventDefault();
        calcularIntegralInmediata();
    });
});

function calcularIntegralInmediata() {
    const fInput = document.getElementById("f").value.trim();
    const resultDiv = document.getElementById("result");

    if (!fInput) {
        mostrarError("Por favor escribe la función a integrar");
        return;
    }

    resultDiv.innerHTML = '<div class="loading">Calculando integral...</div>';

    setTimeout(() => {
        const funcion = limpiarEntrada(fInput);
        const resultado = integrarPolinomioOCombinada(funcion);

        if (resultado) {
            mostrarResultadoExito(fInput, resultado.integral, resultado.pasos);
        } else {
            mostrarError("No se pudo resolver. Usa solo sumas/restas de términos básicos.");
        }
    }, 300);
}

// MEJORADA: ahora elimina paréntesis con fracciones como -(1/2), +(3/4), etc.
function limpiarEntrada(str) {
    let expr = str.replace(/\s/g, "")
                  .replace(/\*\*/g, "^")
                  .toLowerCase();

    // Convertir fracciones con paréntesis → decimales o fracciones limpias
    const fraccionRegex = /([+-]?\()\s*(\d+)\s*\/\s*(\d+)\s*\)/g;
    expr = expr.replace(fraccionRegex, (match, signo, num, den) => {
        const valor = parseFloat(num) / parseFloat(den);
        return signo === "-" ? -valor : "+" + valor;
    });

    // Casos especiales muy comunes como (1/2), (1/3), etc.
    expr = expr.replace(/\+\(1\/2\)/g, "+0.5")
               .replace(/\-\(1\/2\)/g, "-0.5")
               .replace(/\+\(1\/3\)/g, "+1/3")
               .replace(/\-\(1\/3\)/g, "-1/3")
               .replace(/\+\(1\/4\)/g, "+0.25")
               .replace(/\-\(1\/4\)/g, "-0.25");

    return expr;
}

// === SEPARAR TÉRMINOS ===
function separarTerminos(expr) {
    const terminos = [];
    let actual = "";
    let nivel = 0;

    for (let i = 0; i < expr.length; i++) {
        const char = expr[i];
        if (char === "(") nivel++;
        if (char === ")") nivel--;
        if ((char === "+" || char === "-") && nivel === 0 && i > 0) {
            terminos.push(actual);
            actual = char;
        } else {
            actual += char;
        }
    }
    if (actual) terminos.push(actual);
    return terminos;
}
function integrarPolinomioOCombinada(expr) {
    const terminos = separarTerminos(expr);
    const integrados = [];
    const pasos = [];

    for (let termino of terminos) {
        let signo = "+";
        let expresion = termino;

        if (termino.startsWith("-")) {
            signo = "-";
            expresion = termino.slice(1);
        } else if (termino.startsWith("+")) {
            expresion = termino.slice(1);
        }

        const resultado = resolverIntegralInmediata(expresion);
        if (!resultado) return null;

        let integralTermino = resultado.integral;
        if (signo === "-" && !integralTermino.startsWith("-")) {
            integralTermino = "-" + integralTermino.replace(/^\+/, "");
        }

        integrados.push(integralTermino);
        pasos.push(`${signo === "-" ? "−" : "+"} ∫ ${expresion} dx = ${integralTermino}`);
    }

    let integralFinal = integrados.join(" + ").replace(/\+\s*-/g, " - ");
    integralFinal = integralFinal.replace(/^\s*-/, "-").trim();

    return {
        integral: integralFinal + " + C",
        pasos: pasos
    };
}


function resolverIntegralInmediata(f) {
    const reglas = [
        // Constante
        { patron: /^(-?\d*\.?\d+)$/, resolver: m => ({ integral: `${m[1]}x`, regla: "constante" }) },

        // x^n (con o sin coeficiente)
        { patron: /^(-?x)\^(-?\d+\.?\d*)$/, resolver: m => {
            const n = parseFloat(m[2]);
            const esNegativo = m[1] === "-x";
            if (n === -1) return { integral: esNegativo ? "-ln|x|" : "ln|x|" };
            const nuevoExp = n + 1;
            const coef = esNegativo ? -1/nuevoExp : 1/nuevoExp;
            const coefStr = coef === 1 ? "" : coef === -1 ? "-" : coef % 1 === 0 ? coef : coef.toFixed(4).replace(/\.?0+$/, "");
            return { integral: `${coefStr}x^${nuevoExp}` };
        }},

     
        { patron: /^(-?\d*\.?\d*)\*x\^(-?\d+\.?\d*)$/, resolver: m => {
            let k = m[1] || "1";
            if (k === "" || k === "+") k = "1";
            if (k === "-") k = "-1";
            const n = parseFloat(m[2]);
            if (n === -1) return { integral: `${k === "1" ? "" : k === "-1" ? "-" : k + "*"}ln|x|` };
            const nuevoExp = n + 1;
            const coef = parseFloat(k) / nuevoExp;
            const coefStr = coef === 1 ? "" : coef === -1 ? "-" : coef % 1 === 0 ? coef : coef.toFixed(4).replace(/\.?0+$/, "");
            return { integral: `${coefStr}x^${nuevoExp}` };
        }},

        // x sola
        { patron: /^(-?x)$/, resolver: m => ({ integral: m[1] === "-x" ? "-1/2 x^2" : "1/2 x^2" }) },

    
        { patron: /^(-?\d*\.?\d*)\*x$/, resolver: m => {
            let k = m[1] || "1";
            if (k === "" || k === "+") k = "1";
            if (k === "-") k = "-1";
            const coef = parseFloat(k) / 2;
            const coefStr = coef === 1 ? "" : coef === -1 ? "-" : coef % 1 === 0 ? coef : coef.toFixed(4).replace(/\.?0+$/, "");
            return { integral: `${coefStr}x^2` };
        }},

        // Funciones especiales
        { patron: /^(-?\d*\.?\d*)\*e\^x$/, resolver: m => ({ integral: `${m[1] || "1"}e^x`.replace("1e^x", "e^x").replace("-1e^x", "-e^x") }) },
        { patron: /^(-?\d*\.?\d*)\*sin\(x\)$/, resolver: m => ({ integral: `${m[1] ? (m[1] === "-1" ? "-" : m[1] + "*") : "-"}cos(x)` }) },
        { patron: /^(-?\d*\.?\d*)\*cos\(x\)$/, resolver: m => ({ integral: `${m[1] || "1"}sin(x)`.replace("1sin(x)", "sin(x)") }) },
        { patron: /^(-?\d*\.?\d*)\*sec\^2\(x\)$/, resolver: m => ({ integral: `${m[1] || "1"}tan(x)` }) },
        { patron: /^(-?\d*\.?\d*)\/\(1\+x\^2\)$/, resolver: m => ({ integral: `${m[1] || "1"}arctan(x)` }) },
        { patron: /^(-?\d*\.?\d*)\/x$/, resolver: m => ({ integral: `${m[1] || "1"}ln|x|` }) },
    ];

    for (const regla of reglas) {
        const match = f.match(regla.patron);
        if (match) return regla.resolver(match);
    }

    return null;
}
function mostrarResultadoExito(funcionOriginal, integralFinal, pasos) {
    const mostrar = str => str.replace(/\^/g, "<sup>").replace(/\*/g, "⋅")
                              .replace(/1\/2/g, "½").replace(/1\/3/g, "⅓").replace(/1\/4/g, "¼")
                              .replace(/0\.5/g, "½").replace(/0\.25/g, "¼").replace(/0\.75/g, "¾");

    document.getElementById("result").innerHTML = `
        <div class="success">
            <h3>¡Integral resuelta!</h3>
            <div class="integral">
                ∫ ${mostrar(funcionOriginal)} dx = 
                <strong>${mostrar(integralFinal)}</strong>
            </div>
            <details class="pasos">
                <summary>Ver pasos</summary>
                <ol>${pasos.map(p => `<li>${mostrar(p)}</li>`).join("")}</ol>
            </details>
        </div>
    `;
}

function mostrarError(mensaje) {
    document.getElementById("result").innerHTML = `
        <div class="error">
            <p>${mensaje}</p>
            <small>Ejemplos válidos:<br>
            • x^5<br>• -x^4 + 3*x^2 - 5<br>• 6*x^4 - (1/2)*x^3 + (1/2)*x - 2<br>• 4*e^x + 3*sin(x) - cos(x)
            </small>
        </div>
    `;
}