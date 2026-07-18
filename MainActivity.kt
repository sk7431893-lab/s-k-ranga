package com.example.neongridlock

import android.content.Context
import android.os.Bundle
import android.os.SystemClock
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.shape.RoundedCornerFormatter
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import java.util.Locale

// ==========================================
// GAME CORE DATA STRUCTURES & DEFINITIONS
// ==========================================

enum class TileType {
    STRAIGHT,   // Connects opposite sides: Top-Bottom (0, 2)
    ELBOW,      // Connects adjacent sides: Top-Right (0, 1)
    T_JUNCTION  // Connects three sides: Left-Top-Right (3, 0, 1)
}

data class TileState(
    val row: Int,
    val col: Int,
    val type: TileType,
    val rotation: Int // 0 = 0°, 1 = 90°, 2 = 180°, 3 = 270° (clockwise)
) {
    /**
     * Returns the active ports of this tile based on its type and current rotation.
     * Port directions: 0 = Top (North), 1 = Right (East), 2 = Bottom (South), 3 = Left (West)
     */
    fun getActivePorts(): Set<Int> {
        val basePorts = when (type) {
            TileType.STRAIGHT -> setOf(0, 2)
            TileType.ELBOW -> setOf(0, 1)
            TileType.T_JUNCTION -> setOf(3, 0, 1)
        }
        return basePorts.map { (it + rotation) % 4 }.toSet()
    }
}

data class Position(val row: Int, val col: Int)

data class Endpoint(
    val row: Int,
    val col: Int,
    val direction: Int // The direction the node enters/exits the cell (0=Top, 1=Right, 2=Bottom, 3=Left)
)

data class Level(
    val id: Int,
    val name: String,
    val powerSource: Endpoint,
    val endCore: Endpoint,
    val minMoves: Int,
    val initialGrid: List<TileState>
)

// ==========================================
// COLOR PALETTE (CYBERPUNK NEON ASTHETIC)
// ==========================================

object CyberpunkTheme {
    val DeepCharcoal = Color(0xFF121212)
    val SurfaceDark = Color(0xFF1E1E1E)
    val SurfaceBorder = Color(0xFF2C2C2C)
    
    // Neon Accents
    val NeonCyan = Color(0xFF00F0FF)
    val NeonCyanDim = Color(0xFF004D54)
    val NeonEmerald = Color(0xFF10B981)
    val NeonEmeraldDim = Color(0xFF043826)
    val NeonPink = Color(0xFFFF007F)
    val NeonPinkDim = Color(0xFF4A0025)
    
    // Grays
    val TextGray = Color(0xFFA0A0A0)
    val TextDim = Color(0xFF606060)
    val UnpoweredLine = Color(0xFF374151)
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(
                colorScheme = darkColorScheme(
                    background = CyberpunkTheme.DeepCharcoal,
                    surface = CyberpunkTheme.SurfaceDark,
                    primary = CyberpunkTheme.NeonCyan,
                    secondary = CyberpunkTheme.NeonEmerald,
                    tertiary = CyberpunkTheme.NeonPink
                )
            ) {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = CyberpunkTheme.DeepCharcoal
                ) {
                    NeonGridLockApp()
                }
            }
        }
    }
}

// ==========================================
// LEVEL DATA GENERATOR
// ==========================================

fun getPrecodedLevels(): List<Level> {
    return listOf(
        Level(
            id = 1,
            name = "Neon Gateway",
            powerSource = Endpoint(0, 0, 3), // Enters (0,0) from Left
            endCore = Endpoint(3, 3, 1),    // Exits (3,3) to Right
            minMoves = 8,
            initialGrid = listOf(
                TileState(0, 0, TileType.STRAIGHT, 0), // Solution: 1 (Horizontal)
                TileState(0, 1, TileType.STRAIGHT, 0), // Solution: 1 (Horizontal)
                TileState(0, 2, TileType.ELBOW, 0),    // Solution: 2 (Bottom-Left)
                TileState(0, 3, TileType.STRAIGHT, 1), // Solution: 0 (Filler)
                
                TileState(1, 0, TileType.ELBOW, 3),    // Solution: 1 (Filler)
                TileState(1, 1, TileType.T_JUNCTION, 2),// Solution: 0 (Filler)
                TileState(1, 2, TileType.STRAIGHT, 1), // Solution: 0 (Vertical)
                TileState(1, 3, TileType.T_JUNCTION, 3),// Solution: 1 (Filler)
                
                TileState(2, 0, TileType.T_JUNCTION, 0),// Solution: 2 (Filler)
                TileState(2, 1, TileType.STRAIGHT, 1), // Solution: 0 (Filler)
                TileState(2, 2, TileType.ELBOW, 3),    // Solution: 0 (Top-Right)
                TileState(2, 3, TileType.ELBOW, 1),    // Solution: 2 (Bottom-Left)
                
                TileState(3, 0, TileType.STRAIGHT, 0), // Solution: 1 (Filler)
                TileState(3, 1, TileType.ELBOW, 1),    // Solution: 3 (Filler)
                TileState(3, 2, TileType.STRAIGHT, 0), // Solution: 1 (Filler)
                TileState(3, 3, TileType.ELBOW, 3)     // Solution: 0 (Top-Right) - exits Right
            )
        ),
        Level(
            id = 2,
            name = "Cyber Circuit",
            powerSource = Endpoint(1, 0, 3), // Enters (1,0) from Left
            endCore = Endpoint(2, 3, 1),    // Exits (2,3) to Right
            minMoves = 10,
            initialGrid = listOf(
                TileState(0, 0, TileType.ELBOW, 1),    // Filler
                TileState(0, 1, TileType.STRAIGHT, 1), // Filler
                TileState(0, 2, TileType.T_JUNCTION, 0),// Filler
                TileState(0, 3, TileType.ELBOW, 2),    // Filler
                
                TileState(1, 0, TileType.STRAIGHT, 0), // Solution: 1 (Horizontal, path start)
                TileState(1, 1, TileType.ELBOW, 0),    // Solution: 2 (Bottom-Left)
                TileState(1, 2, TileType.STRAIGHT, 0), // Filler
                TileState(1, 3, TileType.T_JUNCTION, 1),// Filler
                
                TileState(2, 0, TileType.T_JUNCTION, 3),// Filler
                TileState(2, 1, TileType.ELBOW, 2),    // Solution: 0 (Top-Right)
                TileState(2, 2, TileType.STRAIGHT, 0), // Solution: 1 (Horizontal)
                TileState(2, 3, TileType.STRAIGHT, 0), // Solution: 1 (Horizontal, path end)
                
                TileState(3, 0, TileType.STRAIGHT, 1), // Filler
                TileState(3, 1, TileType.STRAIGHT, 0), // Filler
                TileState(3, 2, TileType.ELBOW, 3),    // Filler
                TileState(3, 3, TileType.ELBOW, 0)     // Filler
            )
        ),
        Level(
            id = 3,
            name = "Matrix Stream",
            powerSource = Endpoint(0, 1, 0), // Enters (0,1) from Top
            endCore = Endpoint(3, 2, 2),    // Exits (3,2) to Bottom
            minMoves = 7,
            initialGrid = listOf(
                TileState(0, 0, TileType.ELBOW, 2),    // Filler
                TileState(0, 1, TileType.STRAIGHT, 1), // Solution: 0 (Vertical, path start)
                TileState(0, 2, TileType.ELBOW, 1),    // Filler
                TileState(0, 3, TileType.STRAIGHT, 1), // Filler
                
                TileState(1, 0, TileType.STRAIGHT, 0), // Filler
                TileState(1, 1, TileType.T_JUNCTION, 0),// Solution: 1 (Top-Right-Bottom)
                TileState(1, 2, TileType.ELBOW, 0),    // Solution: 2 (Bottom-Left)
                TileState(1, 3, TileType.STRAIGHT, 0), // Filler
                
                TileState(2, 0, TileType.T_JUNCTION, 1),// Filler
                TileState(2, 1, TileType.ELBOW, 3),    // Filler
                TileState(2, 2, TileType.STRAIGHT, 1), // Solution: 0 (Vertical)
                TileState(2, 3, TileType.ELBOW, 2),    // Filler
                
                TileState(3, 0, TileType.STRAIGHT, 0), // Filler
                TileState(3, 1, TileType.ELBOW, 1),    // Filler
                TileState(3, 2, TileType.STRAIGHT, 1), // Solution: 0 (Vertical, path end)
                TileState(3, 3, TileType.ELBOW, 0)     // Filler
            )
        ),
        Level(
            id = 4,
            name = "Core Overflow",
            powerSource = Endpoint(0, 0, 0), // Enters (0,0) from Top
            endCore = Endpoint(3, 3, 2),    // Exits (3,3) to Bottom
            minMoves = 12,
            initialGrid = listOf(
                TileState(0, 0, TileType.ELBOW, 3),    // Solution: 1 (Right-Bottom, path start)
                TileState(0, 1, TileType.STRAIGHT, 0), // Solution: 1 (Horizontal)
                TileState(0, 2, TileType.T_JUNCTION, 0),// Solution: 2 (Right-Bottom-Left)
                TileState(0, 3, TileType.ELBOW, 2),    // Filler
                
                TileState(1, 0, TileType.STRAIGHT, 1), // Filler
                TileState(1, 1, TileType.STRAIGHT, 1), // Filler
                TileState(1, 2, TileType.STRAIGHT, 1), // Solution: 0 (Vertical)
                TileState(1, 3, TileType.T_JUNCTION, 1),// Filler
                
                TileState(2, 0, TileType.ELBOW, 1),    // Filler
                TileState(2, 1, TileType.STRAIGHT, 0), // Filler
                TileState(2, 2, TileType.ELBOW, 2),    // Solution: 0 (Top-Right)
                TileState(2, 3, TileType.ELBOW, 0),    // Solution: 2 (Bottom-Left)
                
                TileState(3, 0, TileType.STRAIGHT, 1), // Filler
                TileState(3, 1, TileType.ELBOW, 0),    // Filler
                TileState(3, 2, TileType.T_JUNCTION, 3),// Filler
                TileState(3, 3, TileType.STRAIGHT, 1)  // Solution: 0 (Vertical, path end)
            )
        ),
        Level(
            id = 5,
            name = "Quantum Grid",
            powerSource = Endpoint(2, 0, 3), // Enters (2,0) from Left
            endCore = Endpoint(1, 3, 1),    // Exits (1,3) to Right
            minMoves = 14,
            initialGrid = listOf(
                TileState(0, 0, TileType.T_JUNCTION, 2),// Filler
                TileState(0, 1, TileType.ELBOW, 1),    // Filler
                TileState(0, 2, TileType.STRAIGHT, 0), // Filler
                TileState(0, 3, TileType.T_JUNCTION, 3),// Filler
                
                TileState(1, 0, TileType.ELBOW, 0),    // Filler
                TileState(1, 1, TileType.ELBOW, 3),    // Solution: 1 (Right-Bottom)
                TileState(1, 2, TileType.STRAIGHT, 0), // Solution: 1 (Horizontal)
                TileState(1, 3, TileType.STRAIGHT, 0), // Solution: 1 (Horizontal, path end)
                
                TileState(2, 0, TileType.STRAIGHT, 0), // Solution: 1 (Horizontal, path start)
                TileState(2, 1, TileType.T_JUNCTION, 1),// Solution: 3 (Bottom-Left-Top)
                TileState(2, 2, TileType.ELBOW, 0),    // Filler
                TileState(2, 3, TileType.STRAIGHT, 1), // Filler
                
                TileState(3, 0, TileType.STRAIGHT, 1), // Filler
                TileState(3, 1, TileType.STRAIGHT, 0), // Filler
                TileState(3, 2, TileType.ELBOW, 3),    // Filler
                TileState(3, 3, TileType.T_JUNCTION, 0) // Filler
            )
        )
    )
}

// ==========================================
// PATHFINDING SOLVER ENGINE
// ==========================================

/**
 * Traces the power path from the power source and returns:
 * - A Set of Positions representing all cells that are energized
 * - A Boolean indicating whether the path has successfully connected to the End Core
 */
fun tracePowerGrid(
    grid: Map<Position, TileState>,
    powerSource: Endpoint,
    endCore: Endpoint
): Pair<Set<Position>, Boolean> {
    val energized = mutableSetOf<Position>()
    val queue = ArrayDeque<Position>()
    
    // Check if the power source can enter the start cell
    val startPos = Position(powerSource.row, powerSource.col)
    val startTile = grid[startPos]
    
    if (startTile != null) {
        // Power source enters from powerSource.direction
        // The start tile must have this port active to receive the power
        if (startTile.getActivePorts().contains(powerSource.direction)) {
            energized.add(startPos)
            queue.addLast(startPos)
        }
    }
    
    while (queue.isNotEmpty()) {
        val currentPos = queue.removeFirst()
        val currentTile = grid[currentPos] ?: continue
        val activePorts = currentTile.getActivePorts()
        
        // Explore all directions
        // 0 = Top, 1 = Right, 2 = Bottom, 3 = Left
        for (dir in activePorts) {
            val nextPos = when (dir) {
                0 -> Position(currentPos.row - 1, currentPos.col)
                1 -> Position(currentPos.row, currentPos.col + 1)
                2 -> Position(currentPos.row + 1, currentPos.col)
                3 -> Position(currentPos.row, currentPos.col - 1)
                else -> continue
            }
            
            // Check boundaries
            if (nextPos.row in 0..3 && nextPos.col in 0..3) {
                val neighborTile = grid[nextPos]
                if (neighborTile != null && !energized.contains(nextPos)) {
                    // To connect, the neighbor tile must have the opposite port active
                    val incomingPort = (dir + 2) % 4
                    if (neighborTile.getActivePorts().contains(incomingPort)) {
                        energized.add(nextPos)
                        queue.addLast(nextPos)
                    }
                }
            }
        }
    }
    
    // Check Win Condition:
    // 1. The cell of the End Core must be energized
    // 2. The tile in that cell must have the exit port active (towards the End Core direction)
    val endPos = Position(endCore.row, endCore.col)
    val endTile = grid[endPos]
    val isConnected = energized.contains(endPos) && 
            endTile != null && 
            endTile.getActivePorts().contains(endCore.direction)
            
    return Pair(energized, isConnected)
}

// ==========================================
// COMPOSABLE INTERFACES (APPLICATION ROOT)
// ==========================================

@Composable
fun NeonGridLockApp() {
    var currentScreen by remember { mutableStateOf("level_select") } // "level_select" or "game_play"
    var selectedLevelId by remember { mutableStateOf(1) }
    
    // Unlocked levels progress (Local Database/DataStore Simulation)
    val context = LocalContext.current
    val sharedPrefs = remember { context.getSharedPreferences("neon_grid_lock_prefs", Context.MODE_PRIVATE) }
    
    var unlockedLevels by remember { 
        mutableStateOf(
            sharedPrefs.getStringSet("unlocked_levels", setOf("1"))?.map { it.toInt() }?.toSet() ?: setOf(1)
        )
    }
    
    var completedLevelsWithPerfect by remember {
        mutableStateOf(
            sharedPrefs.getStringSet("perfect_levels", emptySet())?.map { it.toInt() }?.toSet() ?: emptySet()
        )
    }
    
    val levels = remember { getPrecodedLevels() }
    val currentLevel = levels.first { it.id == selectedLevelId }
    
    val unlockNextLevel = { levelId: Int, isPerfect: Boolean ->
        val newUnlocked = unlockedLevels + levelId
        val newPerfects = if (isPerfect) completedLevelsWithPerfect + (levelId - 1) else completedLevelsWithPerfect
        
        unlockedLevels = newUnlocked
        completedLevelsWithPerfect = newPerfects
        
        sharedPrefs.edit().apply {
            putStringSet("unlocked_levels", newUnlocked.map { it.toString() }.toSet())
            putStringSet("perfect_levels", newPerfects.map { it.toString() }.toSet())
            apply()
        }
    }
    
    if (currentScreen == "level_select") {
        LevelSelectScreen(
            levels = levels,
            unlockedLevels = unlockedLevels,
            perfectLevels = completedLevelsWithPerfect,
            onLevelSelect = { levelId ->
                selectedLevelId = levelId
                currentScreen = "game_play"
            }
        )
    } else {
        GamePlayScreen(
            level = currentLevel,
            onBackToMenu = { currentScreen = "level_select" },
            onLevelCleared = { movesCount, isPerfect ->
                // Unlock the next level
                if (selectedLevelId < levels.size) {
                    unlockNextLevel(selectedLevelId + 1, isPerfect)
                } else if (isPerfect) {
                    unlockNextLevel(selectedLevelId, isPerfect) // Just record perfect clear on final level
                }
            },
            onNextLevel = {
                if (selectedLevelId < levels.size) {
                    selectedLevelId += 1
                } else {
                    currentScreen = "level_select"
                }
            }
        )
    }
}

// ==========================================
// SCREEN 1: LEVEL SELECT
// ==========================================

@Composable
fun LevelSelectScreen(
    levels: List<Level>,
    unlockedLevels: Set<Int>,
    perfectLevels: Set<Int>,
    onLevelSelect: (Int) -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(CyberpunkTheme.DeepCharcoal)
            .padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        // Header
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.padding(top = 40.dp)
        ) {
            Text(
                text = "NEON GRID LOCK",
                fontSize = 32.sp,
                fontWeight = FontWeight.Bold,
                color = CyberpunkTheme.NeonCyan,
                fontFamily = FontFamily.Monospace,
                letterSpacing = 2.sp,
                textAlign = TextAlign.Center
            )
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                text = "OVERRIDE CELLULAR SECURE NETWORKS",
                fontSize = 12.sp,
                color = CyberpunkTheme.NeonPink,
                fontFamily = FontFamily.Monospace,
                fontWeight = FontWeight.SemiBold,
                letterSpacing = 1.sp,
                textAlign = TextAlign.Center
            )
        }
        
        // Level Selection Grid
        LazyVerticalGrid(
            columns = GridCells.Fixed(1),
            verticalArrangement = Arrangement.spacedBy(16.dp),
            modifier = Modifier
                .weight(1f)
                .padding(vertical = 32.dp)
                .fillMaxWidth()
        ) {
            items(levels.size) { index ->
                val level = levels[index]
                val isUnlocked = unlockedLevels.contains(level.id)
                val isPerfect = perfectLevels.contains(level.id)
                
                val cardBorderColor by animateColorAsState(
                    targetValue = if (isUnlocked) CyberpunkTheme.NeonCyan else CyberpunkTheme.SurfaceBorder,
                    animationSpec = tween(durationMillis = 300)
                )
                
                val glowAlpha = if (isUnlocked) 0.15f else 0f
                
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .shadow(
                            elevation = if (isUnlocked) 8.dp else 0.dp,
                            shape = RoundedCornerShape(12.dp),
                            clip = false,
                            ambientColor = CyberpunkTheme.NeonCyan,
                            spotColor = CyberpunkTheme.NeonCyan
                        )
                        .border(
                            width = 1.5.dp,
                            color = cardBorderColor,
                            shape = RoundedCornerShape(12.dp)
                        )
                        .background(
                            brush = Brush.verticalGradient(
                                colors = listOf(
                                    CyberpunkTheme.SurfaceDark,
                                    CyberpunkTheme.SurfaceDark.copy(alpha = 0.9f)
                                )
                            ),
                            shape = RoundedCornerShape(12.dp)
                        )
                        .clip(RoundedCornerShape(12.dp))
                        .clickable(enabled = isUnlocked) { onLevelSelect(level.id) }
                        .padding(20.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "CELL NETWORK ${level.id}",
                                fontSize = 11.sp,
                                color = if (isUnlocked) CyberpunkTheme.NeonPink else CyberpunkTheme.TextDim,
                                fontFamily = FontFamily.Monospace,
                                fontWeight = FontWeight.Bold
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = if (isUnlocked) level.name else "SECURE CODES REQUIRED",
                                fontSize = 18.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (isUnlocked) Color.White else CyberpunkTheme.TextDim,
                                fontFamily = FontFamily.Monospace
                            )
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(
                                text = if (isUnlocked) "Perfect Target: ${level.minMoves} rotations" else "Decompress core to unlock next cell",
                                fontSize = 12.sp,
                                color = if (isUnlocked) CyberpunkTheme.TextGray else CyberpunkTheme.TextDim,
                                fontFamily = FontFamily.Monospace
                            )
                        }
                        
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            if (isPerfect) {
                                Icon(
                                    imageVector = Icons.Default.Star,
                                    contentDescription = "Perfect Clear Star",
                                    tint = CyberpunkTheme.NeonEmerald,
                                    modifier = Modifier
                                        .size(24.dp)
                                        .padding(end = 8.dp)
                                )
                                Text(
                                    text = "PERFECT",
                                    fontSize = 11.sp,
                                    color = CyberpunkTheme.NeonEmerald,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Monospace,
                                    modifier = Modifier.padding(end = 12.dp)
                                )
                            }
                            
                            Text(
                                text = if (isUnlocked) "INITIALIZE" else "LOCKED",
                                fontSize = 12.sp,
                                color = if (isUnlocked) CyberpunkTheme.NeonCyan else CyberpunkTheme.TextDim,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Monospace,
                                modifier = Modifier
                                    .border(
                                        width = 1.dp,
                                        color = if (isUnlocked) CyberpunkTheme.NeonCyan else CyberpunkTheme.TextDim,
                                        shape = RoundedCornerShape(4.dp)
                                    )
                                    .padding(horizontal = 10.dp, vertical = 6.dp)
                            )
                        }
                    }
                }
            }
        }
        
        // Footer credits
        Text(
            text = "SYSTEM ACCESS AUTHORIZATION GRANTED // 2026",
            fontSize = 9.sp,
            color = CyberpunkTheme.TextDim,
            fontFamily = FontFamily.Monospace,
            letterSpacing = 1.sp,
            modifier = Modifier.padding(bottom = 12.dp)
        )
    }
}

// ==========================================
// SCREEN 2: GAMEPLAY WORKSPACE
// ==========================================

@Composable
fun GamePlayScreen(
    level: Level,
    onBackToMenu: () -> Unit,
    onLevelCleared: (Int, Boolean) -> Unit,
    onNextLevel: () -> Unit
) {
    // Scaffold state
    var gridState by remember(level) {
        mutableStateOf(level.initialGrid.associateBy { Position(it.row, it.col) })
    }
    
    var movesCount by remember(level) { mutableStateOf(0) }
    var secondsElapsed by remember(level) { mutableStateOf(0) }
    var gameWon by remember(level) { mutableStateOf(false) }
    var isPerfectClear by remember(level) { mutableStateOf(false) }
    
    // Realtime analysis of path connection
    val traceResult = remember(gridState) {
        tracePowerGrid(gridState, level.powerSource, level.endCore)
    }
    val energizedCells = traceResult.first
    val isCoreConnected = traceResult.second
    
    // Trigger win when connection established
    LaunchedEffect(isCoreConnected) {
        if (isCoreConnected && !gameWon) {
            gameWon = true
            isPerfectClear = movesCount <= level.minMoves
            onLevelCleared(movesCount, isPerfectClear)
        }
    }
    
    // Timer Loop
    LaunchedEffect(gameWon, level) {
        if (!gameWon) {
            secondsElapsed = 0
            while (true) {
                delay(1000)
                secondsElapsed++
            }
        }
    }
    
    val formatTime = { totalSeconds: Int ->
        val minutes = totalSeconds / 60
        val seconds = totalSeconds % 60
        String.format(Locale.US, "%02d:%02d", minutes, seconds)
    }
    
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(CyberpunkTheme.DeepCharcoal)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(20.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            // Status bar
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 20.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(
                    onClick = onBackToMenu,
                    modifier = Modifier
                        .border(1.dp, CyberpunkTheme.SurfaceBorder, RoundedCornerShape(8.dp))
                        .background(CyberpunkTheme.SurfaceDark)
                ) {
                    Icon(
                        imageVector = Icons.Default.ArrowBack,
                        contentDescription = "Return to Menu",
                        tint = Color.White
                    )
                }
                
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        text = "CELL NETWORK ${level.id}",
                        fontSize = 11.sp,
                        color = CyberpunkTheme.NeonPink,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = level.name,
                        fontSize = 20.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White,
                        fontFamily = FontFamily.Monospace
                    )
                }
                
                IconButton(
                    onClick = {
                        gridState = level.initialGrid.associateBy { Position(it.row, it.col) }
                        movesCount = 0
                        secondsElapsed = 0
                        gameWon = false
                    },
                    modifier = Modifier
                        .border(1.dp, CyberpunkTheme.SurfaceBorder, RoundedCornerShape(8.dp))
                        .background(CyberpunkTheme.SurfaceDark)
                ) {
                    Icon(
                        imageVector = Icons.Default.Refresh,
                        contentDescription = "Reset Level Grid",
                        tint = CyberpunkTheme.NeonCyan
                    )
                }
            }
            
            // Counters Dashboard
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 12.dp)
                    .border(1.dp, CyberpunkTheme.SurfaceBorder, RoundedCornerShape(12.dp))
                    .background(CyberpunkTheme.SurfaceDark)
                    .padding(16.dp),
                horizontalArrangement = Arrangement.SpaceEvenly,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        text = "MOVES / PERFECT",
                        fontSize = 10.sp,
                        color = CyberpunkTheme.TextGray,
                        fontFamily = FontFamily.Monospace
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = "$movesCount / ${level.minMoves}",
                        fontSize = 18.sp,
                        fontWeight = FontWeight.Bold,
                        color = if (movesCount <= level.minMoves) CyberpunkTheme.NeonCyan else CyberpunkTheme.NeonPink,
                        fontFamily = FontFamily.Monospace
                    )
                }
                
                Box(
                    modifier = Modifier
                        .width(1.dp)
                        .height(24.dp)
                        .background(CyberpunkTheme.SurfaceBorder)
                )
                
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        text = "DURATION",
                        fontSize = 10.sp,
                        color = CyberpunkTheme.TextGray,
                        fontFamily = FontFamily.Monospace
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = formatTime(secondsElapsed),
                        fontSize = 18.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White,
                        fontFamily = FontFamily.Monospace
                    )
                }
            }
            
            // Puzzle stage and grids
            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth(),
                contentAlignment = Alignment.Center
            ) {
                GridBoardStage(
                    grid = gridState,
                    powerSource = level.powerSource,
                    endCore = level.endCore,
                    energizedCells = energizedCells,
                    isCoreConnected = isCoreConnected,
                    onTileClicked = { pos ->
                        if (!gameWon) {
                            val tile = gridState[pos]
                            if (tile != null) {
                                // Rotate tile 90deg clockwise
                                val updatedTile = tile.copy(rotation = (tile.rotation + 1) % 4)
                                gridState = gridState.toMutableMap().apply {
                                    put(pos, updatedTile)
                                }
                                movesCount++
                            }
                        }
                    }
                )
            }
            
            // Security system override hint
            Text(
                text = "CLICK CELLS TO ROTATE CIRCUIT PATHS",
                fontSize = 10.sp,
                color = CyberpunkTheme.TextDim,
                fontFamily = FontFamily.Monospace,
                letterSpacing = 1.sp,
                modifier = Modifier.padding(bottom = 12.dp)
            )
        }
        
        // Celebration overlay
        if (gameWon) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color.Black.copy(alpha = 0.85f)),
                contentAlignment = Alignment.Center
            ) {
                Column(
                    modifier = Modifier
                        .padding(24.dp)
                        .border(2.dp, CyberpunkTheme.NeonEmerald, RoundedCornerShape(16.dp))
                        .background(CyberpunkTheme.SurfaceDark)
                        .padding(32.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(
                        text = "SYSTEM BYPASS SUCCESS",
                        color = CyberpunkTheme.NeonEmerald,
                        fontSize = 24.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace,
                        letterSpacing = 1.sp,
                        textAlign = TextAlign.Center
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "NETWORK CORES ALIGNED & POWERED",
                        color = CyberpunkTheme.TextGray,
                        fontSize = 12.sp,
                        fontFamily = FontFamily.Monospace,
                        textAlign = TextAlign.Center
                    )
                    
                    Spacer(modifier = Modifier.height(24.dp))
                    
                    if (isPerfectClear) {
                        Box(
                            modifier = Modifier
                                .border(1.5.dp, CyberpunkTheme.NeonCyan, RoundedCornerShape(8.dp))
                                .background(CyberpunkTheme.NeonCyanDim.copy(alpha = 0.4f))
                                .padding(horizontal = 16.dp, vertical = 8.dp)
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    imageVector = Icons.Default.Star,
                                    contentDescription = "Perfect Badge",
                                    tint = CyberpunkTheme.NeonCyan,
                                    modifier = Modifier.size(20.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = "PERFECT CLEAR ACHIEVED",
                                    color = CyberpunkTheme.NeonCyan,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Monospace
                                )
                            }
                        }
                        Spacer(modifier = Modifier.height(20.dp))
                    }
                    
                    // Final metrics
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(text = "OVERRIDE MOVES:", color = CyberpunkTheme.TextDim, fontFamily = FontFamily.Monospace, fontSize = 13.sp)
                            Text(text = "$movesCount rotations", color = Color.White, fontFamily = FontFamily.Monospace, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(text = "OPTIMAL MOVES:", color = CyberpunkTheme.TextDim, fontFamily = FontFamily.Monospace, fontSize = 13.sp)
                            Text(text = "${level.minMoves} rotations", color = CyberpunkTheme.NeonCyan, fontFamily = FontFamily.Monospace, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(text = "ELAPSED TIME:", color = CyberpunkTheme.TextDim, fontFamily = FontFamily.Monospace, fontSize = 13.sp)
                            Text(text = formatTime(secondsElapsed), color = Color.White, fontFamily = FontFamily.Monospace, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                    
                    Spacer(modifier = Modifier.height(32.dp))
                    
                    Button(
                        onClick = onNextLevel,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = CyberpunkTheme.NeonEmerald,
                            contentColor = Color.Black
                        ),
                        shape = RoundedCornerShape(8.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = "CONTINUE TO NEXT CELL",
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace,
                            letterSpacing = 1.sp
                        )
                    }
                }
            }
        }
    }
}

// ==========================================
// COMPOSABLE: GRID BOARD STAGE ARCHITECTURE
// ==========================================

@Composable
fun GridBoardStage(
    grid: Map<Position, TileState>,
    powerSource: Endpoint,
    endCore: Endpoint,
    energizedCells: Set<Position>,
    isCoreConnected: Boolean,
    onTileClicked: (Position) -> Unit
) {
    // Stage with outer emitters and core receivers
    Box(
        modifier = Modifier
            .size(340.dp)
            .border(2.dp, CyberpunkTheme.SurfaceBorder, RoundedCornerShape(16.dp))
            .background(CyberpunkTheme.SurfaceDark)
            .padding(20.dp)
    ) {
        // Draw connection beam emitters on the border
        Canvas(modifier = Modifier.fillMaxSize()) {
            val cellSize = size.width / 4f
            
            // 1. Draw Power Source Node
            val psRow = powerSource.row
            val psCol = powerSource.col
            val psDir = powerSource.direction
            val psX = when (psDir) {
                3 -> -10.dp.toPx()
                1 -> size.width + 10.dp.toPx()
                else -> psCol * cellSize + cellSize / 2f
            }
            val psY = when (psDir) {
                0 -> -10.dp.toPx()
                2 -> size.height + 10.dp.toPx()
                else -> psRow * cellSize + cellSize / 2f
            }
            
            drawCircle(
                color = CyberpunkTheme.NeonEmerald,
                radius = 12.dp.toPx(),
                center = Offset(psX, psY)
            )
            drawCircle(
                color = Color.White,
                radius = 5.dp.toPx(),
                center = Offset(psX, psY)
            )
            
            // Draw a beam connecting the emitter into the cell boundary
            val beamStartX = psX
            val beamStartY = psY
            val beamEndX = when (psDir) {
                3 -> 0f
                1 -> size.width
                else -> psCol * cellSize + cellSize / 2f
            }
            val beamEndY = when (psDir) {
                0 -> 0f
                2 -> size.height
                else -> psRow * cellSize + cellSize / 2f
            }
            
            drawLine(
                color = CyberpunkTheme.NeonEmerald,
                start = Offset(beamStartX, beamStartY),
                end = Offset(beamEndX, beamEndY),
                strokeWidth = 4.dp.toPx(),
                cap = StrokeCap.Round
            )
            
            // 2. Draw End Core Node
            val ecRow = endCore.row
            val ecCol = endCore.col
            val ecDir = endCore.direction
            val ecX = when (ecDir) {
                3 -> -10.dp.toPx()
                1 -> size.width + 10.dp.toPx()
                else -> ecCol * cellSize + cellSize / 2f
            }
            val ecY = when (ecDir) {
                0 -> -10.dp.toPx()
                2 -> size.height + 10.dp.toPx()
                else -> ecRow * cellSize + cellSize / 2f
            }
            
            val coreColor = if (isCoreConnected) CyberpunkTheme.NeonEmerald else CyberpunkTheme.NeonPink
            drawCircle(
                color = coreColor,
                radius = 12.dp.toPx(),
                center = Offset(ecX, ecY)
            )
            drawCircle(
                color = Color.White,
                radius = 5.dp.toPx(),
                center = Offset(ecX, ecY)
            )
            
            // Draw a receiver beam connecting cell to core
            val recStartX = when (ecDir) {
                3 -> 0f
                1 -> size.width
                else -> ecCol * cellSize + cellSize / 2f
            }
            val recStartY = when (ecDir) {
                0 -> 0f
                2 -> size.height
                else -> ecRow * cellSize + cellSize / 2f
            }
            
            drawLine(
                color = coreColor,
                start = Offset(recStartX, recStartY),
                end = Offset(ecX, ecY),
                strokeWidth = 4.dp.toPx(),
                cap = StrokeCap.Round
            )
        }
        
        // Grid Tiles
        Column(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            for (row in 0..3) {
                Row(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    for (col in 0..3) {
                        val pos = Position(row, col)
                        val tile = grid[pos]
                        val isEnergized = energizedCells.contains(pos)
                        
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .aspectRatio(1f)
                                .padding(3.dp)
                        ) {
                            if (tile != null) {
                                TileView(
                                    tile = tile,
                                    isEnergized = isEnergized,
                                    onClick = { onTileClicked(pos) }
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

// ==========================================
// COMPOSABLE: CORE GRAPHICS RENDERING (CANVAS)
// ==========================================

@Composable
fun TileView(
    tile: TileState,
    isEnergized: Boolean,
    onClick: () -> Unit
) {
    // Rotation animate logic
    val rotationAngle by animateFloatAsState(
        targetValue = tile.rotation * 90f,
        animationSpec = tween(durationMillis = 250)
    )
    
    val lineActiveColor = CyberpunkTheme.NeonEmerald
    val lineInactiveColor = CyberpunkTheme.UnpoweredLine
    
    val lineColor by animateColorAsState(
        targetValue = if (isEnergized) lineActiveColor else lineInactiveColor,
        animationSpec = tween(durationMillis = 300)
    )
    
    val tileBackground by animateColorAsState(
        targetValue = if (isEnergized) Color(0xFF14241E) else CyberpunkTheme.DeepCharcoal,
        animationSpec = tween(durationMillis = 300)
    )
    
    val borderLightColor by animateColorAsState(
        targetValue = if (isEnergized) CyberpunkTheme.NeonEmerald.copy(alpha = 0.4f) else CyberpunkTheme.SurfaceBorder,
        animationSpec = tween(durationMillis = 300)
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .border(1.dp, borderLightColor, RoundedCornerShape(6.dp))
            .background(tileBackground, RoundedCornerShape(6.dp))
            .clip(RoundedCornerShape(6.dp))
            .clickable(
                onClick = onClick,
                indication = null, // Disable default ripples for clean responsive click
                interactionSource = remember { MutableInteractionSource() }
            )
    ) {
        Canvas(
            modifier = Modifier
                .fillMaxSize()
                .rotate(rotationAngle)
        ) {
            val center = Offset(size.width / 2f, size.height / 2f)
            val strokeWidthNormal = 4.dp.toPx()
            val strokeWidthGlow = 10.dp.toPx()
            
            // Connection points mapping in canvas local coords:
            // Port 0 (Top): Offset(width/2, 0)
            // Port 1 (Right): Offset(width, height/2)
            // Port 2 (Bottom): Offset(width/2, height)
            // Port 3 (Left): Offset(0, height/2)
            
            when (tile.type) {
                TileType.STRAIGHT -> {
                    // Straight Line connects Top and Bottom locally
                    // Draw outer low-opacity wide line to simulate neon light scattering (glow)
                    if (isEnergized) {
                        drawLine(
                            color = lineActiveColor.copy(alpha = 0.25f),
                            start = Offset(size.width / 2f, 0f),
                            end = Offset(size.width / 2f, size.height),
                            strokeWidth = strokeWidthGlow,
                            cap = StrokeCap.Round
                        )
                    }
                    
                    // Core solid wire line
                    drawLine(
                        color = lineColor,
                        start = Offset(size.width / 2f, 0f),
                        end = Offset(size.width / 2f, size.height),
                        strokeWidth = strokeWidthNormal,
                        cap = StrokeCap.Round
                    )
                }
                
                TileType.ELBOW -> {
                    // Elbow/L-bend connects Top and Right locally (Curve arc)
                    // We draw quadratic Bezier curve or exact path from top to right
                    val topPoint = Offset(size.width / 2f, 0f)
                    val rightPoint = Offset(size.width, size.height / 2f)
                    
                    val path = Path().apply {
                        moveTo(topPoint.x, topPoint.y)
                        quadraticTo(center.x, center.y, rightPoint.x, rightPoint.y)
                    }
                    
                    if (isEnergized) {
                        drawPath(
                            path = path,
                            color = lineActiveColor.copy(alpha = 0.25f),
                            style = Stroke(width = strokeWidthGlow, cap = StrokeCap.Round)
                        )
                    }
                    
                    drawPath(
                        path = path,
                        color = lineColor,
                        style = Stroke(width = strokeWidthNormal, cap = StrokeCap.Round)
                    )
                }
                
                TileType.T_JUNCTION -> {
                    // T-junction connects Left, Top, and Right locally
                    val leftPoint = Offset(0f, size.height / 2f)
                    val rightPoint = Offset(size.width, size.height / 2f)
                    val topPoint = Offset(size.width / 2f, 0f)
                    
                    // Horizontal line and vertical branch
                    if (isEnergized) {
                        drawLine(
                            color = lineActiveColor.copy(alpha = 0.25f),
                            start = leftPoint,
                            end = rightPoint,
                            strokeWidth = strokeWidthGlow,
                            cap = StrokeCap.Round
                        )
                        drawLine(
                            color = lineActiveColor.copy(alpha = 0.25f),
                            start = center,
                            end = topPoint,
                            strokeWidth = strokeWidthGlow,
                            cap = StrokeCap.Round
                        )
                    }
                    
                    drawLine(
                        color = lineColor,
                        start = leftPoint,
                        end = rightPoint,
                        strokeWidth = strokeWidthNormal,
                        cap = StrokeCap.Round
                    )
                    drawLine(
                        color = lineColor,
                        start = center,
                        end = topPoint,
                        strokeWidth = strokeWidthNormal,
                        cap = StrokeCap.Round
                    )
                }
            }
            
            // Draw central connection node point
            drawCircle(
                color = if (isEnergized) Color.White else lineColor,
                radius = 3.dp.toPx(),
                center = center
            )
        }
    }
}
